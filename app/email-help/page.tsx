import Link from "next/link";
import { ArrowLeft, ExternalLink, Home, Info, MailCheck } from "lucide-react";
import { Logo } from "@/components/Logo";
import { Card, CardContent } from "@/components/ui/Card";
import { SDUT_INFO, UNOFFICIAL_NOTICE } from "@/lib/constants/sdut";

const EMAIL_RELATED_NOTICE_URL = "https://dz.sdut.edu.cn/2025/1112/c12756a553730/page.htm";
const STUDENT_EMAIL_GUIDE_URL = "https://nic.sdut.edu.cn/2016/1214/c2583a70050/page.htm";
const STUDENT_EMAIL_HELP_EXAMPLE = "21110100154@stumail.sdut.edu.cn";

const helpSections = [
  {
    title: "什么是学生邮箱",
    items: [
      "山东理工大学学生邮箱用于学生身份验证、校园通知和部分校内服务登录。莲心来信当前仅支持使用山东理工大学学生邮箱完成验证。"
    ]
  },
  {
    title: "本平台支持的邮箱格式",
    items: [
      `当前支持的学生邮箱格式为：${SDUT_INFO.studentEmailSuffix}`,
      `示例：${STUDENT_EMAIL_HELP_EXAMPLE}`,
      "请输入完整邮箱地址，不要只输入学号。"
    ]
  }
];

const faqs = [
  {
    question: "Q1：可以用 QQ 邮箱、163 邮箱、Gmail 吗？",
    answer: "A：不可以。当前仅支持山东理工大学学生邮箱。"
  },
  {
    question: "Q2：可以用 @sdut.edu.cn 吗？",
    answer: "A：当前平台验证规则以 @stumail.sdut.edu.cn 学生邮箱为准。"
  },
  {
    question: "Q3：为什么必须使用学生邮箱？",
    answer: "A：学生邮箱用于确认用户大概率是山东理工大学在校学生，从而降低陌生人混入和虚假身份风险。"
  },
  {
    question: "Q4：平台会公开我的完整邮箱吗？",
    answer: "A：不会。完整邮箱默认隐藏，匹配成功后也只展示邮箱已验证状态或脱敏邮箱。只有双方都同意通过校园邮箱联系后，才会展示完整邮箱。"
  }
];

function HelpCard({ title, items }: { title: string; items: string[] }) {
  return (
    <Card className="border-white/70 bg-white/88 shadow-sm backdrop-blur-sm">
      <CardContent>
        <h2 className="text-lg font-semibold tracking-normal text-campus-ink">{title}</h2>
        <div className="mt-4 grid gap-2 text-sm leading-7 text-slate-700">
          {items.map((item) => (
            <p key={item} className="flex gap-2">
              <span className="mt-3 h-1.5 w-1.5 shrink-0 rounded-full bg-campus-lake" />
              <span>{item}</span>
            </p>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function StudentEmailUnknownCard() {
  return (
    <Card className="border-white/70 bg-white/88 shadow-sm backdrop-blur-sm">
      <CardContent className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold tracking-normal text-campus-ink">如果你不知道自己的学生邮箱</h2>
          <p className="mt-3 text-sm leading-7 text-slate-700">
            可以先查看学校信息化建设与管理处的邮箱说明页面，再结合学院通知、辅导员说明或学校信息化服务部门答复确认账号和初始密码。
          </p>
        </div>

        <div className="rounded-ui border border-emerald-100 bg-emerald-50/70 p-4">
          <p className="text-sm font-semibold text-campus-ink">学校邮箱说明入口</p>
          <div className="mt-3 grid gap-3">
            <a
              href={EMAIL_RELATED_NOTICE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center justify-between gap-3 rounded-ui border border-emerald-200 bg-white px-4 py-3 text-sm font-medium text-campus-pine shadow-sm transition hover:border-campus-lake hover:bg-campus-mist"
            >
              <span className="flex flex-wrap items-center gap-2">
                山东理工大学邮箱使用相关事宜
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">推荐先看</span>
              </span>
              <ExternalLink className="h-4 w-4 shrink-0 transition group-hover:translate-x-0.5" />
            </a>
            <a
              href={STUDENT_EMAIL_GUIDE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center justify-between gap-3 rounded-ui border border-emerald-100 bg-white/90 px-4 py-3 text-sm font-medium text-campus-pine shadow-sm transition hover:border-campus-lake hover:bg-campus-mist"
            >
              <span>山东理工大学学生邮箱使用说明</span>
              <ExternalLink className="h-4 w-4 shrink-0 transition group-hover:translate-x-0.5" />
            </a>
          </div>

          <div className="mt-4 rounded-ui border border-amber-200 bg-amber-50/90 p-4 shadow-sm">
            <div className="flex gap-3">
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700">
                <Info className="h-4 w-4" />
              </div>
              <div>
                <h3 className="font-semibold tracking-normal text-amber-950">登录小提示</h3>
                <p className="mt-2 text-sm leading-7 text-amber-900">
                  部分年级的初始密码说明可能与实际情况存在差异。以 2022 级为例，若按页面说明输入后仍登录失败，可以尝试将初始密码首字母 s 改为大写 S。若仍无法登录，请以学院通知、辅导员说明或学校信息化服务部门答复为准。
                </p>
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function EmailHelpPage() {
  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_18%_8%,rgba(255,232,184,0.55),transparent_26%),linear-gradient(135deg,#eef7f0,#fff8ed_55%,#f7fbf8)] text-campus-ink">
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
        <div className="mb-7 flex flex-wrap items-center justify-between gap-3">
          <Logo />
          <Link className="inline-flex items-center gap-2 rounded-ui bg-white/80 px-4 py-2 text-sm font-medium text-campus-pine shadow-sm hover:bg-white" href="/">
            <Home className="h-4 w-4" />
            返回首页
          </Link>
        </div>

        <section className="rounded-[24px] border border-white/70 bg-white/78 p-5 shadow-soft backdrop-blur-md sm:p-7">
          <div className="flex h-12 w-12 items-center justify-center rounded-ui bg-campus-mist text-campus-pine">
            <MailCheck className="h-6 w-6" />
          </div>
          <h1 className="mt-5 text-3xl font-semibold leading-tight tracking-normal sm:text-4xl">如何获得山理工学生邮箱</h1>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-600">
            如果你还不确定自己的学生邮箱如何使用，可以先查看下面的说明。正式操作方式请以学校官方通知或学校信息化服务平台说明为准。
          </p>
        </section>

        <div className="mt-5 grid gap-4">
          {helpSections.map((section) => (
            <HelpCard key={section.title} title={section.title} items={section.items} />
          ))}

          <StudentEmailUnknownCard />

          <Card className="border-white/70 bg-white/88 shadow-sm backdrop-blur-sm">
            <CardContent>
              <h2 className="text-lg font-semibold tracking-normal text-campus-ink">常见问题</h2>
              <div className="mt-4 grid gap-4 text-sm leading-7 text-slate-700">
                {faqs.map((faq) => (
                  <div key={faq.question} className="rounded-ui bg-campus-rice/70 p-4">
                    <p className="font-medium text-campus-ink">{faq.question}</p>
                    <p className="mt-1 text-slate-600">{faq.answer}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="border-amber-100 bg-amber-50/90 shadow-none">
            <CardContent>
              <p className="text-sm leading-7 text-amber-800">{UNOFFICIAL_NOTICE}</p>
            </CardContent>
          </Card>

          <div className="flex flex-col gap-3 sm:flex-row">
            <Link className="inline-flex min-h-10 items-center justify-center gap-2 rounded-ui bg-campus-pine px-4 py-2 text-sm font-medium text-white transition hover:bg-campus-ink" href="/login">
              <ArrowLeft className="h-4 w-4" />
              返回邮箱验证
            </Link>
            <Link className="inline-flex min-h-10 items-center justify-center rounded-ui bg-white px-4 py-2 text-sm font-medium text-campus-ink shadow-sm transition hover:bg-campus-mist" href="/">
              返回首页
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
