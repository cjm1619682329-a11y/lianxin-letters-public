"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Toast } from "@/components/ui/Toast";
import { isSupabaseAuthMode } from "@/lib/auth/auth-mode";
import { isSdutStudentEmail, normalizeStudentEmail } from "@/lib/auth/student-email";
import { saveLocalAuthSession } from "@/lib/auth/local-session";
import { BRAND_AVATAR, BRAND_NAME, BRAND_SUBTITLE } from "@/lib/constants/brand";
import { EMAIL_ERROR_MESSAGE } from "@/lib/constants/sdut";
import { mockCurrentProfile } from "@/lib/mock/data";
import type { Profile, User } from "@/lib/types";
import { AUTH_REQUIRED_MESSAGE } from "@/lib/utils/auth";
import { getEmailDomain, maskEmail } from "@/lib/utils/email";
import { readJson, writeJson } from "@/lib/utils/storage";
import styles from "./LoginPage.module.css";

interface SupabaseAuthUser {
  id: string;
  email: string;
  maskedEmail?: string;
}

interface LoginResponse {
  ok: boolean;
  message?: string;
  user?: User | SupabaseAuthUser;
}

interface CodeResponse {
  ok?: boolean;
  message?: string;
}

interface PasswordResponse {
  ok?: boolean;
  message?: string;
}

type AuthView = "login" | "register" | "reset";
type LoginMethod = "password" | "code";

const SUPABASE_CODE_SUCCESS_MESSAGE = "验证码已发送，请查看学生邮箱。";
const CODE_FALLBACK_ERROR_MESSAGE = "学生邮箱验证码暂时不可用，请稍后再试。";
const MOCK_CODE_SENT_MESSAGE = "验证码已发送。";
const PASSWORD_LOGIN_FAILED_MESSAGE = "邮箱或密码不正确，请重试；也可以使用验证码登录。";
const PASSWORD_UPDATE_FAILED_MESSAGE = "密码设置失败，请稍后再试。";
const PASSWORD_MIN_LENGTH = 6;
const STUDENT_EMAIL_PLACEHOLDER = "20230000000@stumail.sdut.edu.cn";

function passwordValidationError(password: string, confirmPassword?: string) {
  if (!password.trim()) return "密码不能为空。";
  if (password.length < PASSWORD_MIN_LENGTH) return "密码至少 6 位。";
  if (typeof confirmPassword === "string" && password !== confirmPassword) return "两次输入的密码不一致。";
  return "";
}

export default function LoginPage() {
  const router = useRouter();
  const [view, setView] = useState<AuthView>("login");
  const [loginMethod, setLoginMethod] = useState<LoginMethod>("password");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [nickname, setNickname] = useState("");
  const [registerPassword, setRegisterPassword] = useState("");
  const [confirmRegisterPassword, setConfirmRegisterPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [isSendingCode, setIsSendingCode] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [hasRequestedCode, setHasRequestedCode] = useState(false);
  const [verifiedRegisterUser, setVerifiedRegisterUser] = useState<User | SupabaseAuthUser | null>(null);
  const [verifiedResetEmail, setVerifiedResetEmail] = useState("");
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const normalizedEmail = useMemo(() => normalizeStudentEmail(email), [email]);

  useEffect(() => {
    router.prefetch("/profile");
  }, [router]);

  useEffect(() => {
    if (window.location.search.includes("reason=auth")) {
      setError(AUTH_REQUIRED_MESSAGE);
    }
  }, []);

  useEffect(() => {
    if (resendCooldown <= 0) return;

    const timer = window.setTimeout(() => {
      setResendCooldown((current) => Math.max(current - 1, 0));
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [resendCooldown]);

  function getCodeEndpoint() {
    return isSupabaseAuthMode() ? "/api/auth/supabase-code" : "/api/auth/mock-code";
  }

  function getLoginEndpoint() {
    return isSupabaseAuthMode() ? "/api/auth/supabase-login" : "/api/auth/mock-login";
  }

  function toLocalUser(authUser: User | SupabaseAuthUser): User {
    if ("emailDomain" in authUser) return authUser;

    const now = new Date().toISOString();
    const authEmail = normalizeStudentEmail(authUser.email || normalizedEmail);

    return {
      id: authUser.id,
      email: authEmail,
      emailDomain: getEmailDomain(authEmail),
      emailVerified: true,
      role: "user",
      status: "incomplete_profile",
      createdAt: now,
      updatedAt: now
    };
  }

  function saveNicknameDraft(userId: string, value: string) {
    const trimmed = value.trim();
    if (!trimmed) return;

    const currentProfile = readJson<Profile>("sdut-match:profile", mockCurrentProfile);
    writeJson("sdut-match:profile", {
      ...mockCurrentProfile,
      ...currentProfile,
      userId,
      nickname: trimmed,
      updatedAt: new Date().toISOString()
    });
  }

  function finishLogin(authUser: User | SupabaseAuthUser, options?: { nicknameDraft?: string; message?: string }) {
    const savedUser = toLocalUser(authUser);
    writeJson("sdut-match:user", savedUser);
    saveLocalAuthSession({
      authMode: isSupabaseAuthMode() ? "supabase" : "mock",
      userId: savedUser.id || "mock-user",
      email: savedUser.email,
      emailVerified: true
    });
    saveNicknameDraft(savedUser.id, options?.nicknameDraft ?? "");
    setToast(options?.message || `已验证：${maskEmail(savedUser.email)}`);
    setTimeout(() => router.push("/profile"), 160);
  }

  function getCodeButtonLabel() {
    if (isSendingCode) return "发送中";
    if (resendCooldown > 0) return `${resendCooldown}s`;
    if (hasRequestedCode) return "获取验证码";
    return "获取验证码";
  }

  function switchView(nextView: AuthView) {
    setView(nextView);
    setLoginMethod("password");
    setError("");
    setCode("");
    setVerifiedRegisterUser(null);
    setVerifiedResetEmail("");
  }

  async function sendCode() {
    if (isSendingCode || resendCooldown > 0) return;

    setError("");

    if (!isSdutStudentEmail(normalizedEmail)) {
      setError(EMAIL_ERROR_MESSAGE);
      return;
    }

    setIsSendingCode(true);

    try {
      const response = await fetch(getCodeEndpoint(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: normalizedEmail }),
        cache: "no-store"
      });
      const data = (await response.json().catch(() => ({}))) as CodeResponse;

      if (!response.ok || data.ok !== true) {
        setError(data.message || CODE_FALLBACK_ERROR_MESSAGE);
        return;
      }

      setToast(isSupabaseAuthMode() ? SUPABASE_CODE_SUCCESS_MESSAGE : data.message || MOCK_CODE_SENT_MESSAGE);
      setHasRequestedCode(true);
      setResendCooldown(60);
    } catch {
      setError(CODE_FALLBACK_ERROR_MESSAGE);
    } finally {
      setIsSendingCode(false);
    }

    setTimeout(() => setToast(""), 2600);
  }

  async function verifyCodeAndGetUser(): Promise<User | SupabaseAuthUser | null> {
    const response = await fetch(getLoginEndpoint(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: normalizedEmail, code, isAdult: true, isStudent: true, agreed: true }),
      cache: "no-store"
    });
    const data = (await response.json().catch(() => ({}))) as LoginResponse;

    if (!response.ok || !data.user) {
      setError(data.message || "验证码不正确或已过期，请重新获取。");
      return null;
    }

    return data.user;
  }

  async function setSupabasePassword(nextPassword: string) {
    if (!isSupabaseAuthMode()) return true;

    const response = await fetch("/api/auth/supabase-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: nextPassword }),
      cache: "no-store"
    });
    const data = (await response.json().catch(() => ({}))) as PasswordResponse;

    return response.ok && data.ok === true;
  }

  async function submitLogin() {
    if (!isSdutStudentEmail(normalizedEmail)) {
      setError(EMAIL_ERROR_MESSAGE);
      return;
    }

    if (loginMethod === "password") {
      const passwordError = passwordValidationError(loginPassword);
      if (passwordError) {
        setError(passwordError);
        return;
      }

      if (!isSupabaseAuthMode()) {
        setError("密码登录暂未启用，请使用验证码登录。");
        setLoginPassword("");
        return;
      }

      try {
        const response = await fetch("/api/auth/supabase-password-login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: normalizedEmail, password: loginPassword }),
          cache: "no-store"
        });
        const data = (await response.json().catch(() => ({}))) as LoginResponse;

        if (!response.ok || !data.user) {
          setError(PASSWORD_LOGIN_FAILED_MESSAGE);
          return;
        }

        finishLogin(data.user);
      } catch {
        setError(PASSWORD_LOGIN_FAILED_MESSAGE);
      } finally {
        setLoginPassword("");
      }

      return;
    }

    if (!code.trim()) {
      setError("请输入验证码。");
      return;
    }

    try {
      const user = await verifyCodeAndGetUser();
      if (user) finishLogin(user);
    } catch {
      setError("登录失败，请稍后重试。");
    }
  }

  async function submitRegister() {
    if (!isSdutStudentEmail(normalizedEmail)) {
      setError(EMAIL_ERROR_MESSAGE);
      return;
    }

    if (!code.trim() && !verifiedRegisterUser) {
      setError("请输入验证码。");
      return;
    }

    const trimmedNickname = nickname.trim();
    if (!trimmedNickname) {
      setError("请填写昵称。");
      return;
    }

    const passwordError = passwordValidationError(registerPassword, confirmRegisterPassword);
    if (passwordError) {
      setError(passwordError);
      return;
    }

    if (!agreed) {
      setError("请先阅读并同意隐私协议和免责声明。");
      return;
    }

    try {
      const user = verifiedRegisterUser ?? (await verifyCodeAndGetUser());
      if (!user) return;

      setVerifiedRegisterUser(user);
      const passwordOk = await setSupabasePassword(registerPassword);

      if (!passwordOk) {
        setError(PASSWORD_UPDATE_FAILED_MESSAGE);
        return;
      }

      setVerifiedRegisterUser(null);
      finishLogin(user, {
        nicknameDraft: trimmedNickname,
        message: "注册成功，之后可以使用校园邮箱和密码登录。"
      });
    } catch {
      setError("注册失败，请稍后重试。");
    } finally {
      setRegisterPassword("");
      setConfirmRegisterPassword("");
    }
  }

  async function submitResetPassword() {
    if (!isSdutStudentEmail(normalizedEmail)) {
      setError(EMAIL_ERROR_MESSAGE);
      return;
    }

    if (!code.trim() && verifiedResetEmail !== normalizedEmail) {
      setError("请输入验证码。");
      return;
    }

    const passwordError = passwordValidationError(newPassword, confirmNewPassword);
    if (passwordError) {
      setError(passwordError);
      return;
    }

    if (!isSupabaseAuthMode()) {
      setError("当前环境暂不支持密码重置，请使用验证码登录。");
      setNewPassword("");
      setConfirmNewPassword("");
      return;
    }

    try {
      if (verifiedResetEmail !== normalizedEmail) {
        const user = await verifyCodeAndGetUser();
        if (!user) return;
        setVerifiedResetEmail(normalizedEmail);
      }

      const passwordOk = await setSupabasePassword(newPassword);
      if (!passwordOk) {
        setError(PASSWORD_UPDATE_FAILED_MESSAGE);
        return;
      }

      setToast("密码已重置，可以返回登录。");
      setView("login");
      setLoginMethod("password");
      setCode("");
      setVerifiedResetEmail("");
    } catch {
      setError("密码重置失败，请稍后重试。");
    } finally {
      setNewPassword("");
      setConfirmNewPassword("");
    }
  }

  async function submit() {
    if (isSubmitting) return;

    setError("");
    setIsSubmitting(true);

    try {
      if (view === "register") {
        await submitRegister();
      } else if (view === "reset") {
        await submitResetPassword();
      } else {
        await submitLogin();
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  const isLogin = view === "login";
  const isRegister = view === "register";
  const isReset = view === "reset";
  const submitLabel = isRegister ? "注册" : isReset ? "重置密码" : "登录";

  return (
    <div className={styles.page}>
      <div aria-hidden="true" className={styles.background} />
      <div aria-hidden="true" className={styles.overlay} />

      <main className={styles.content}>
        <div className={styles.panel}>
          <section className={`${styles.card} ${isLogin ? styles.loginCard : ""}`} aria-label="校园邮箱账号入口">
            <header className={styles.brandRow}>
              <div className={styles.brand}>
                {avatarFailed ? (
                  <div className={styles.avatarFallback}>山</div>
                ) : (
                  <Image
                    src={BRAND_AVATAR}
                    alt="莲心来信头像"
                    width={60}
                    height={60}
                    className={styles.avatar}
                    onError={() => setAvatarFailed(true)}
                  />
                )}
                <div>
                  <p className={styles.brandName}>{BRAND_NAME}</p>
                  <p className={styles.brandSubtitle}>{BRAND_SUBTITLE}</p>
                </div>
              </div>
              <Link className={styles.emailHelpLink} href="/email-help">
                获取校园邮箱
              </Link>
            </header>

            <div className={styles.heading}>
              <p className={styles.kicker}>{isReset ? "PASSWORD RESET" : isLogin ? "WELCOME BACK" : "SDUT MAIL CONNECTED"}</p>
              <h1>{isReset ? "找回密码" : isLogin ? "登录" : "已接入校园邮箱"}</h1>
              <p>
                {isReset
                  ? "输入注册邮箱接收验证码，然后设置一个新的登录密码。"
                  : isLogin
                    ? "回到你的大厅，查看问卷、匹配状态和联系方式。"
                    : "用学生邮箱完成验证，设置之后登录用的密码。"}
              </p>
            </div>

            <div className={styles.form}>
              <label className={styles.formGroup}>
                <span>{isReset ? "注册邮箱" : "校园邮箱"}</span>
                {isRegister || isReset || loginMethod === "code" ? (
                  <div className={styles.withButton}>
                    <input
                      value={email}
                      onChange={(event) => setEmail(event.target.value.toLowerCase())}
                      placeholder={STUDENT_EMAIL_PLACEHOLDER}
                      inputMode="email"
                      autoComplete="email"
                    />
                    <button type="button" onClick={sendCode} disabled={isSendingCode || resendCooldown > 0}>
                      {getCodeButtonLabel()}
                    </button>
                  </div>
                ) : (
                  <input
                    value={email}
                    onChange={(event) => setEmail(event.target.value.toLowerCase())}
                    placeholder={STUDENT_EMAIL_PLACEHOLDER}
                    inputMode="email"
                    autoComplete="email"
                  />
                )}
              </label>

              {isLogin && loginMethod === "password" ? (
                <label className={styles.formGroup}>
                  <span>密码</span>
                  <input
                    value={loginPassword}
                    onChange={(event) => setLoginPassword(event.target.value)}
                    placeholder="至少 6 位"
                    type="password"
                    autoComplete="current-password"
                  />
                  <button type="button" className={styles.forgotLink} onClick={() => switchView("reset")}>
                    忘记密码？
                  </button>
                </label>
              ) : null}

              {(!isLogin || loginMethod === "code") ? (
                <label className={styles.formGroup}>
                  <span>验证码</span>
                  <input value={code} onChange={(event) => setCode(event.target.value)} placeholder="请输入验证码" inputMode="numeric" />
                </label>
              ) : null}

              {isRegister ? (
                <>
                  <label className={styles.formGroup}>
                    <span>昵称</span>
                    <input value={nickname} onChange={(event) => setNickname(event.target.value)} placeholder="之后可在资料页修改" autoComplete="nickname" />
                  </label>
                  <label className={styles.formGroup}>
                    <span>密码</span>
                    <input
                      value={registerPassword}
                      onChange={(event) => setRegisterPassword(event.target.value)}
                      placeholder="至少 6 位"
                      type="password"
                      autoComplete="new-password"
                    />
                  </label>
                  <label className={styles.formGroup}>
                    <span>确认密码</span>
                    <input
                      value={confirmRegisterPassword}
                      onChange={(event) => setConfirmRegisterPassword(event.target.value)}
                      placeholder="再次输入密码"
                      type="password"
                      autoComplete="new-password"
                    />
                  </label>
                  <label className={styles.checkboxRow}>
                    <input type="checkbox" checked={agreed} onChange={(event) => setAgreed(event.target.checked)} />
                    <span>
                      我已阅读并同意
                      <Link href="/privacy">隐私协议</Link>
                      和
                      <Link href="/rules">免责声明</Link>
                    </span>
                  </label>
                </>
              ) : null}

              {isReset ? (
                <>
                  <label className={styles.formGroup}>
                    <span>新密码</span>
                    <input
                      value={newPassword}
                      onChange={(event) => setNewPassword(event.target.value)}
                      placeholder="至少 6 位"
                      type="password"
                      autoComplete="new-password"
                    />
                  </label>
                  <label className={styles.formGroup}>
                    <span>确认新密码</span>
                    <input
                      value={confirmNewPassword}
                      onChange={(event) => setConfirmNewPassword(event.target.value)}
                      placeholder="再次输入新密码"
                      type="password"
                      autoComplete="new-password"
                    />
                  </label>
                </>
              ) : null}

              {error ? <p className={styles.error}>{error}</p> : null}

              <button type="button" className={styles.primaryButton} onClick={submit} disabled={isSubmitting || (isRegister && !agreed)}>
                {isSubmitting ? "处理中..." : submitLabel}
              </button>

              <div className={styles.footerLinks}>
                {isLogin ? (
                  <>
                    {loginMethod === "password" ? (
                      <button type="button" onClick={() => setLoginMethod("code")}>
                        获取验证码登录
                      </button>
                    ) : (
                      <button type="button" onClick={() => setLoginMethod("password")}>
                        使用密码登录
                      </button>
                    )}
                    <p>
                      还没有账号？
                      <button type="button" onClick={() => switchView("register")}>
                        立即注册
                      </button>
                    </p>
                  </>
                ) : (
                  <button type="button" onClick={() => switchView("login")}>
                    返回登录
                  </button>
                )}
              </div>
            </div>
          </section>
        </div>
      </main>

      <p className={styles.motto}>厚德 博学 笃行 至善</p>
      <Toast message={toast} tone="success" />
    </div>
  );
}
