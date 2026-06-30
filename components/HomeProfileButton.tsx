"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { isMockAuthenticated } from "@/lib/utils/auth";

export function HomeProfileButton() {
  const router = useRouter();

  function goNext() {
    router.push(isMockAuthenticated() ? "/profile" : "/login");
  }

  return (
    <Button variant="secondary" onClick={goNext}>
      填写资料
    </Button>
  );
}
