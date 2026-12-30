import type { Metadata } from "next";
import { RegisterForm } from "@/components/auth/RegisterForm";

export const metadata: Metadata = {
  title: "Create account — MediGrowth AI",
  description: "Create your MediGrowth AI account and organisation.",
};

export default function RegisterPage() {
  return <RegisterForm />;
}
