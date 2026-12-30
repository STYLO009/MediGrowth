import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata: Metadata = {
  title: "Login — MediGrowth AI",
  description: "Sign in to your MediGrowth AI account.",
};

export default function LoginPage() {
  return <LoginForm />;
}
