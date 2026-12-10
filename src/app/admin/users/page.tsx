import { ActionForm, Submit } from "@/components/admin/form";
import { Badge } from "@/components/ui";
import { formatVnd } from "@/lib/pricing";
import { requireAdmin } from "@/lib/session";
import { formatDateTime } from "@/lib/utils";
import { adminListUsers } from "@/server/admin";
import { setUserBlockedAction, setUserRoleAction } from "../actions";

export const metadata = { title: "Người dùng" };

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const me = await requireAdmin();
  const { q } = await searchParams;
  const list = await adminListUsers(q?.trim() || undefined);

  return (
    <div>
      <h1 className="text-2xl font-extrabold">Người dùng</h1>
      <form className="mt-4">
        <input name="q" defaultValue={q} placeholder="Tìm theo tên, email, số điện thoại..." className="input max-w-sm" />
      </form>

      <div className="mt-4 overflow-x-auto rounded-2xl bg-white shadow-sm ring-1 ring-black/5">
        <table className="w-full text-left text-sm">
          <thead className="bg-black/[.02] text-xs text-ink/50">
            <tr>
              <th className="px-4 py-3">Người dùng</th>
              <th>Quyền</th>
              <th className="text-center">Đơn</th>
              <th className="text-right">Đã chi</th>
              <th>Tham gia</th>
              <th />
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {list.map((u) => {
              const self = u.id === me.id;
              return (
                <tr key={u.id} className={u.isBlocked ? "bg-red-50/40" : ""}>
                  <td className="px-4 py-3">
                    <span className="font-semibold">{u.name}</span> {self && <span className="text-xs text-ink/40">(bạn)</span>}
                    <p className="text-xs text-ink/50">{u.email}{u.phone && ` · ${u.phone}`}</p>
                  </td>
                  <td>
                    {u.role === "admin" ? <Badge tone="blue">Admin</Badge> : <Badge>Khách</Badge>}{" "}
                    {u.isBlocked && <Badge tone="red">Bị khoá</Badge>}
                  </td>
                  <td className="text-center">{u.orders}</td>
                  <td className="text-right font-medium">{u.spent ? formatVnd(u.spent) : "—"}</td>
                  <td className="pl-4 text-xs text-ink/60">{formatDateTime(u.createdAt)}</td>
                  <td className="py-2 pr-4">
                    {!self && (
                      <div className="flex justify-end gap-1">
                        <ActionForm
                          action={setUserRoleAction.bind(null, u.id, u.role === "admin" ? "customer" : "admin")}
                          confirm={u.role === "admin" ? `Thu hồi quyền admin của ${u.name}?` : `Cấp quyền admin cho ${u.name}?`}
                        >
                          <Submit variant="secondary" className="px-3 py-1 text-xs">{u.role === "admin" ? "Bỏ admin" : "Cấp admin"}</Submit>
                        </ActionForm>
                        <ActionForm
                          action={setUserBlockedAction.bind(null, u.id, !u.isBlocked)}
                          confirm={u.isBlocked ? undefined : `Khoá tài khoản ${u.email}? Người này sẽ bị đăng xuất ngay.`}
                        >
                          <Submit variant={u.isBlocked ? "secondary" : "danger"} className="px-3 py-1 text-xs">{u.isBlocked ? "Mở khoá" : "Khoá"}</Submit>
                        </ActionForm>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!list.length && <p className="p-10 text-center text-sm text-ink/50">Không tìm thấy người dùng.</p>}
      </div>
    </div>
  );
}
