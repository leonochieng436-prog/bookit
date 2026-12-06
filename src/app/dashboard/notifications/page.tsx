import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";

const CHANNELS = ["EMAIL", "WHATSAPP"] as const;
const STATUSES = ["PENDING", "PROCESSING", "SENT", "DELIVERED", "FAILED", "CANCELLED"] as const;
const TYPES: Record<string, string> = {
  NEW_BOOKING: "New booking",
  APPOINTMENT_REMINDER: "Appointment reminder",
  DAILY_SUMMARY: "Daily schedule",
  BOOKING_STATUS: "Booking status update",
};

export default async function Notifications({ searchParams }: {
  searchParams: Promise<{ channel?: string; status?: string }>;
}) {
  const { tid } = await requireOwner();
  const params = await searchParams;
  const channel = CHANNELS.find((item) => item === params.channel);
  const status = STATUSES.find((item) => item === params.status);
  const rows = await db.notificationLog.findMany({
    where: { tenantId: tid, ...(channel ? { channel } : {}), ...(status ? { status } : {}) },
    include: { booking: { include: { customer: { select: { name: true } }, service: { select: { name: true } } } } },
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  return <div className="notification-history-page">
    <header><nav>Business operations <span>/</span> Notifications</nav><h1>Notification history</h1><p>Review booking alerts, reminders, daily summaries and delivery outcomes.</p></header>
    <form method="get" className="notification-history-filters">
      <label>Channel<select name="channel" defaultValue={channel ?? ""}><option value="">All channels</option>{CHANNELS.map((item) => <option key={item}>{item}</option>)}</select></label>
      <label>Delivery status<select name="status" defaultValue={status ?? ""}><option value="">All statuses</option>{STATUSES.map((item) => <option key={item}>{item}</option>)}</select></label>
      <button type="submit">Filter</button><Link href="/dashboard/notifications">Clear</Link>
    </form>
    {!rows.length ? <div className="notification-history-empty"><strong>No notifications found</strong><p>Notifications will appear here as bookings and scheduled jobs are processed.</p><Link href="/dashboard/settings/notifications">Configure notifications</Link></div> : (
      <div className="notification-history-table-wrap"><table className="notification-history-table">
        <thead><tr><th>Notification</th><th>Booking</th><th>Channel / recipient</th><th>Status</th><th>Created</th><th>Delivery details</th></tr></thead>
        <tbody>{rows.map((row) => <tr key={row.id}>
          <td>{TYPES[row.type]}<small>{row.id.slice(0, 10)}</small></td>
          <td>{row.booking ? <Link href={`/dashboard/bookings/${row.booking.id}`}>{row.booking.customer.name}<small>{row.booking.service.name}</small></Link> : row.type === "DAILY_SUMMARY" ? "Daily schedule" : "Test notification"}</td>
          <td>{row.channel}<small>{row.recipient}</small></td>
          <td><span className={`notification-status-badge is-${row.status.toLowerCase()}`}>{row.status}</span><small>{row.attemptCount} attempt{row.attemptCount === 1 ? "" : "s"}</small></td>
          <td>{new Intl.DateTimeFormat("en-KE", { dateStyle: "medium", timeStyle: "short" }).format(row.createdAt)}</td>
          <td>{row.errorMessage ? <span className="notification-error-text">{row.errorMessage}</span> : row.sentAt ? `Accepted ${new Intl.DateTimeFormat("en-KE", { timeStyle: "short" }).format(row.sentAt)}` : "Waiting to send"}</td>
        </tr>)}</tbody>
      </table></div>
    )}
    {rows.length === 200 && <p className="notification-history-limit">Showing the latest 200 notifications.</p>}
  </div>;
}
