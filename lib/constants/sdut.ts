import { BRAND_AVATAR, BRAND_NAME, BRAND_SUBTITLE } from "@/lib/constants/brand";

export const SDUT_INFO = {
  schoolName: "山东理工大学",
  shortName: "山理工",
  englishName: "SDUT",
  city: "山东省淄博市",
  officialDomain: "sdut.edu.cn",
  studentEmailDomain: "stumail.sdut.edu.cn",
  studentEmailSuffix: "@stumail.sdut.edu.cn",
  studentEmailExample: "202300000000@stumail.sdut.edu.cn",
  siteName: BRAND_NAME,
  englishSiteName: BRAND_SUBTITLE
} as const;

export const UNOFFICIAL_NOTICE =
  "本平台为学生自发校园匹配项目，非山东理工大学官方平台。校名、校徽、校园图片等素材如需正式使用，请确认相关授权。";

export const ASSET_PATHS = {
  logo: "/images/sdut-logo.png",
  brandAvatar: BRAND_AVATAR,
  autumnHero: "/images/sdut-autumn-hero.jpg",
  campusHero: "/images/sdut-campus-hero.jpg",
  campusLake: "/images/sdut-campus-lake.jpg",
  campusSpring: "/images/sdut-campus-spring.jpg"
} as const;

export const EMAIL_ERROR_MESSAGE =
  "目前仅支持山东理工大学学生邮箱注册，请使用 @stumail.sdut.edu.cn 邮箱。";

export const LOGIN_HINT =
  "本平台仅面向山东理工大学在校学生开放，请使用山理工学生邮箱完成验证。";