"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useRealtime } from "@/hooks/use-realtime";
import type { Session } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { signOut as signOutService } from "@/services/auth";
import { touchLastSeen } from "@/services/admin";
import { clearUrlCache } from "@/lib/signed-urls";
import { SetupScreen } from "@/components/layout/setup-screen";
import type { Couple, Profile } from "@/types";

import { tr } from "@/lib/i18n/tr";
import { setMoneyCurrency } from "@/utils/money";
type Status = "loading" | "signed-out" | "ready" | "error";

type WorkspaceData = {
  profile: Profile | null;
  couple: Couple | null;
  partner: Profile | null;
  memberCount: number;
};

const EMPTY: WorkspaceData = { profile: null, couple: null, partner: null, memberCount: 0 };

/**
 * Последние известные данные хранятся на устройстве, чтобы при открытии приложение показывалось сразу,
 * а свежие данные подтягивались в фоне. Хранится только то, что человек и так видит на экране; при выходе запись удаляется.
 */
const CACHE_KEY = "together:workspace:v1";
type CachedWorkspace = { userId: string; data: WorkspaceData };
function readCache(): CachedWorkspace | null {
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    const parsed = raw ? (JSON.parse(raw) as CachedWorkspace) : null;
    return parsed?.userId && parsed.data?.profile ? parsed : null;
  } catch { return null; }
}
function writeCache(userId: string, data: WorkspaceData) {
  try { window.localStorage.setItem(CACHE_KEY, JSON.stringify({ userId, data } satisfies CachedWorkspace)); } catch { /* без хранилища просто грузим как раньше */ }
}
function clearCache() {
  try { window.localStorage.removeItem(CACHE_KEY); } catch { /* ignore */ }
}

export type Workspace = WorkspaceData & {
  status: Status;
  session: Session | null;
  /** true после перехода по ссылке «восстановить пароль» */
  recovery: boolean;
  /** true, если человек сам нажал «Выйти» (тогда его не нужно отправлять на страницу входа) */
  wasExplicitSignOut: () => boolean;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
};

const WorkspaceContext = createContext<Workspace | null>(null);

export function useWorkspace(): Workspace {
  const value = useContext(WorkspaceContext);
  if (!value) throw new Error(tr("workspace-provider.1"));
  return value;
}

/**
 * Одно место, где приложение знает: кто вошёл, есть ли у него пара и кто партнёр.
 * Все страницы читают это состояние, а доступ к данным в любом случае защищён
 * политиками RLS в самой базе.
 */
export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [status, setStatus] = useState<Status>("loading");
  const [session, setSession] = useState<Session | null>(null);
  const [data, setData] = useState<WorkspaceData>(EMPTY);
  const [recovery, setRecovery] = useState(false);
  const requestId = useRef(0);
  const sessionRef = useRef<Session | null>(null);
  const explicitSignOut = useRef(false);

  const load = useCallback(async (current: Session) => {
    const client = supabase;
    if (!client) return;
    const id = ++requestId.current;
    try {
      const userId = current.user.id;

      // Быстрый путь: один запрос к базе (миграция 037). Если её ещё нет или она вернула ошибку, идём прежним путём ниже.
      const fast = await client.rpc("get_workspace");
      if (!fast.error && fast.data) {
        const row = fast.data as { profile: Profile | null; couple: Couple | null; member_ids: string[]; partner: Profile | null; alias: string | null };
        const partner: Profile | null = row.partner
          ? { ...row.partner, real_name: row.partner.display_name, ...(row.alias ? { display_name: row.alias } : {}) }
          : null;
        if (id !== requestId.current) return; // пришёл более свежий запрос
        const fresh = { profile: row.profile, couple: row.couple, partner, memberCount: row.member_ids?.length ?? 0 };
        setData(fresh);
        setStatus("ready");
        writeCache(userId, fresh);
        void touchLastSeen();
        return;
      }

      const [profileRes, membershipRes] = await Promise.all([
        client.from("profiles").select("*").eq("id", userId).maybeSingle(),
        client.from("couple_members").select("couple_id").eq("user_id", userId).maybeSingle(),
      ]);
      if (profileRes.error) throw profileRes.error;
      if (membershipRes.error) throw membershipRes.error;

      let couple: Couple | null = null;
      let partner: Profile | null = null;
      let memberCount = 0;

      if (membershipRes.data) {
        const coupleId = membershipRes.data.couple_id as string;
        const [coupleRes, membersRes] = await Promise.all([
          client.from("couples").select("*").eq("id", coupleId).maybeSingle(),
          client.from("couple_members").select("user_id").eq("couple_id", coupleId),
        ]);
        if (coupleRes.error) throw coupleRes.error;
        if (membersRes.error) throw membersRes.error;
        couple = coupleRes.data as Couple | null;
        memberCount = membersRes.data?.length ?? 0;
        const partnerId = membersRes.data?.find((row) => row.user_id !== userId)?.user_id as string | undefined;
        if (partnerId) {
          const partnerRes = await client.from("profiles").select("*").eq("id", partnerId).maybeSingle();
          if (partnerRes.error) throw partnerRes.error;
          partner = partnerRes.data as Profile | null;
          if (partner) {
            // Своё имя для партнёра: подставляем его везде, где показывается имя. Если таблицы ещё нет, остаётся настоящее имя.
            const aliasRes = await client.from("partner_aliases").select("alias").eq("user_id", userId).eq("partner_id", partnerId).maybeSingle();
            const alias = !aliasRes.error ? (aliasRes.data?.alias as string | undefined) : undefined;
            partner = alias ? { ...partner, real_name: partner.display_name, display_name: alias } : { ...partner, real_name: partner.display_name };
          }
        }
      }

      if (id !== requestId.current) return; // пришёл более свежий запрос
      const fresh = { profile: profileRes.data as Profile | null, couple, partner, memberCount };
      setData(fresh);
      setStatus("ready");
      writeCache(userId, fresh);
      void touchLastSeen();
    } catch {
      if (id !== requestId.current) return;
      // Нет связи, а данные с прошлого раза уже показаны: остаёмся в приложении, а не уходим на экран ошибки
      setStatus((prev) => (prev === "ready" ? prev : "error"));
    }
  }, []);

  // Мгновенный запуск: если на устройстве есть данные с прошлого раза, показываем их, пока идёт вход и свежий запрос
  useEffect(() => {
    const cached = readCache();
    if (!cached) return;
    const id = requestAnimationFrame(() => {
      setData((prev) => (prev.profile ? prev : cached.data));
      setStatus((prev) => (prev === "loading" ? "ready" : prev));
    });
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    const client = supabase;
    if (!client) return;

    const { data: listener } = client.auth.onAuthStateChange((event, next) => {
      sessionRef.current = next;
      setSession(next);

      if (event === "PASSWORD_RECOVERY") {
        setRecovery(true);
        router.push("/reset-password");
      }

      if (!next) {
        clearUrlCache(); // сессия закончилась (в том числе сама): ссылки на фото с устройства убираем
        clearCache();
        requestId.current++;
        setData(EMPTY);
        setStatus("signed-out");
        if (event === "SIGNED_OUT") setRecovery(false);
        return;
      }

      explicitSignOut.current = false;

      // Сохранённые данные другого человека показывать нельзя
      const cached = readCache();
      if (cached && cached.userId !== next.user.id) { clearCache(); setData(EMPTY); setStatus("loading"); }

      // Обновление токена данные не меняет.
      if (event === "TOKEN_REFRESHED") return;

      // Не показываем загрузку, если пользователь уже в приложении (например, вкладка снова стала активной).
      setStatus((prev) => (prev === "ready" ? prev : "loading"));
      // Запросы к базе нельзя делать прямо внутри этого колбэка — откладываем.
      setTimeout(() => void load(next), 0);
    });

    return () => listener.subscription.unsubscribe();
  }, [load, router]);

  const refresh = useCallback(async () => {
    if (sessionRef.current) await load(sessionRef.current);
  }, [load]);

  // Партнёр подключился или поменял настройки пары (функции, дата): подхватываем без перезагрузки.
  const coupleId = data.couple?.id;
  useRealtime("couples", refresh, { filter: coupleId ? `id=eq.${coupleId}` : undefined, enabled: Boolean(coupleId) });
  useRealtime("couple_members", refresh, { filter: coupleId ? `couple_id=eq.${coupleId}` : undefined, enabled: Boolean(coupleId) });

  const signOut = useCallback(async () => {
    explicitSignOut.current = true; // ставим до выхода, чтобы AuthGate не увёл на /login
    await signOutService();
    router.replace("/");
  }, [router]);

  const wasExplicitSignOut = useCallback(() => explicitSignOut.current, []);

  // Валюта копилки известна сразу, как загрузилась пара: суммы везде показываются в ней
  setMoneyCurrency(data.couple?.currency);

  const value = useMemo<Workspace>(
    () => ({ ...data, status, session, recovery, wasExplicitSignOut, refresh, signOut }),
    [data, status, session, recovery, wasExplicitSignOut, refresh, signOut],
  );

  if (!isSupabaseConfigured) return <SetupScreen />;
  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

/** Куда вести человека после входа: пара есть — в пространство, нет — на подключение. */
export function homePathFor(workspace: Pick<Workspace, "couple">): string {
  return workspace.couple ? "/dashboard" : "/couple";
}
