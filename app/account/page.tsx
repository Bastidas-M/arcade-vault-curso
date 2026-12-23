"use client";

import Account from "@/components/Account";
import { useNavigate } from "@/hooks/useNavigate";

export default function AccountPage() {
  const navigate = useNavigate();
  return <Account navigate={navigate} />;
}
