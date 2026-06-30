"use client";

import { useEffect, useState } from "react";
import styles from "./BetaNotice.module.css";

const BETA_NOTICE_STORAGE_KEY = "lianxin_beta_notice_dismissed";

export function BetaNotice() {
  const [mounted, setMounted] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    setMounted(true);

    try {
      setDismissed(window.localStorage.getItem(BETA_NOTICE_STORAGE_KEY) === "true");
    } catch {
      setDismissed(false);
    }
  }, []);

  function dismissNotice() {
    setDismissed(true);

    try {
      window.localStorage.setItem(BETA_NOTICE_STORAGE_KEY, "true");
    } catch {
      // Local storage can be unavailable in private contexts; hiding the notice is enough.
    }
  }

  if (!mounted || dismissed) {
    return null;
  }

  return (
    <aside className={styles.notice} aria-label="内测提示">
      <div className={styles.content}>
        <p className={styles.title}>内测版</p>
        <p className={styles.text}>
          莲心来信是学生自发项目，非山东理工大学官方平台。当前匹配功能仍在受控测试中，不建议填写过度隐私内容；遇到问题可点“建议反馈”。
        </p>
      </div>
      <button type="button" className={styles.closeButton} onClick={dismissNotice}>
        知道了
      </button>
    </aside>
  );
}
