"use client";

import { useActionState } from "react";
import { STAFF_PERMISSIONS, type StaffPermission } from "@/lib/staff-permissions";
import { inviteStaff, revokeStaff, updateStaff } from "./actions";

type Staff = { userId: string; email: string; permissions: StaffPermission[] };

function PermissionFields({ selected = [] }: { selected?: StaffPermission[] }) {
  return (
    <fieldset className="grid gap-3 sm:grid-cols-2">
      <legend className="mb-3 text-sm text-[#aaa79b]">سطح دسترسی</legend>
      {STAFF_PERMISSIONS.map((permission) => (
        <label className="flex items-center gap-2 text-sm" key={permission.id}>
          <input defaultChecked={selected.includes(permission.id)} name="permissions" type="checkbox" value={permission.id} />
          {permission.label}
        </label>
      ))}
    </fieldset>
  );
}

function Message({ state }: { state: { error?: string; success?: string } }) {
  return state.error || state.success ? (
    <p className={state.error ? "text-sm text-red-300" : "text-sm text-emerald-300"} role={state.error ? "alert" : "status"}>
      {state.error || state.success}
    </p>
  ) : null;
}

export function InviteStaffForm() {
  const [state, action, pending] = useActionState(inviteStaff, {});
  return (
    <form action={action} className="space-y-5 rounded-2xl border border-white/10 bg-[#171716] p-5">
      <label className="block text-sm">ایمیل همکار
        <input className="mt-2 block w-full rounded-lg border border-white/10 bg-[#10100f] p-3" dir="ltr" name="email" required type="email" />
      </label>
      <PermissionFields />
      <Message state={state} />
      <button className="rounded-lg bg-[#d6ad56] px-4 py-2 text-sm text-[#211a0d] disabled:opacity-50" disabled={pending}>ارسال دعوت</button>
    </form>
  );
}

export function StaffRow({ staff }: { staff: Staff }) {
  const [updateState, updateAction, updating] = useActionState(updateStaff, {});
  const [revokeState, revokeAction, revoking] = useActionState(revokeStaff, {});
  return (
    <article className="space-y-4 rounded-2xl border border-white/10 bg-[#171716] p-5">
      <p className="text-sm" dir="ltr">{staff.email}</p>
      <form action={updateAction} className="space-y-4">
        <input name="user_id" type="hidden" value={staff.userId} />
        <PermissionFields selected={staff.permissions} />
        <Message state={updateState} />
        <button className="rounded-lg border border-white/20 px-4 py-2 text-sm disabled:opacity-50" disabled={updating}>ذخیره دسترسی</button>
      </form>
      <form action={revokeAction}>
        <input name="user_id" type="hidden" value={staff.userId} />
        <Message state={revokeState} />
        <button className="mt-2 text-sm text-red-300 disabled:opacity-50" disabled={revoking}>لغو دسترسی</button>
      </form>
    </article>
  );
}
