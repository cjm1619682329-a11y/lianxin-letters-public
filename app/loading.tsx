export default function Loading() {
  return (
    <div className="grid min-h-screen place-items-center bg-[#f7fbf8] px-4 text-campus-ink">
      <div className="w-full max-w-sm rounded-ui border border-emerald-100 bg-white/90 p-5 text-center shadow-sm">
        <div className="mx-auto h-9 w-9 animate-spin rounded-full border-2 border-emerald-100 border-t-campus-pine" />
        <p className="mt-4 text-sm font-semibold text-campus-ink">正在打开...</p>
        <p className="mt-2 text-xs leading-5 text-slate-500">页面马上就好，请稍等片刻。</p>
      </div>
    </div>
  );
}
