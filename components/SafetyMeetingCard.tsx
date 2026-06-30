import { ShieldCheck } from "lucide-react";
import { Card, CardContent } from "@/components/ui/Card";

const tips = [
  "第一次见面建议选择校园公共区域。",
  "不要直接前往宿舍、偏僻地点或校外陌生地点。",
  "如果聊天中出现借钱、诱导转账、威胁、骚扰等情况，请及时举报。",
  "你可以随时结束了解、拉黑或举报对方。",
  "联系方式只有双方同意后才会展示。"
];

export function SafetyMeetingCard() {
  return (
    <Card className="border-teal-100 bg-gradient-to-br from-emerald-50 to-white shadow-none">
      <CardContent className="space-y-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-ui bg-white text-campus-pine">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-semibold text-campus-ink">第一次见面的小提醒</h3>
            <p className="text-sm text-slate-600">安全感也应该是慢慢了解的一部分。</p>
          </div>
        </div>
        <ul className="grid gap-2 text-sm leading-6 text-slate-700">
          {tips.map((tip) => (
            <li key={tip} className="flex gap-2">
              <span className="mt-2 h-1.5 w-1.5 rounded-full bg-campus-lake" />
              <span>{tip}</span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
