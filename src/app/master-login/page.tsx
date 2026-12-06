import { redirect } from "next/navigation";

export default function MasterLoginPage() {
  redirect("/login?next=%2Fmaster-admin");
}
