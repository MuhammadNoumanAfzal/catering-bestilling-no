import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { Bell, CreditCard, MessageCircle, PackageCheck, Star, Utensils } from "lucide-react";

const TYPE_STYLES = {
  "order-update": {
    badge: "from-[#fff2e9] to-[#ffe2cf] text-[#c96532] border-[#f3c4a7]",
    dot: "bg-[#de6f3a]",
    labelKey: "nav.notificationTypes.orderUpdate",
  },
  payment: {
    badge: "from-[#ecfff4] to-[#d9f7e7] text-[#1f8a52] border-[#b9e9cd]",
    dot: "bg-[#1f8a52]",
    labelKey: "nav.notificationTypes.payment",
  },
  review: {
    badge: "from-[#fff8e8] to-[#ffeab8] text-[#b7791f] border-[#f3d38a]",
    dot: "bg-[#d38a17]",
    labelKey: "nav.notificationTypes.review",
  },
  delivery: {
    badge: "from-[#eef7ff] to-[#deefff] text-[#2d6fa3] border-[#bfdcff]",
    dot: "bg-[#2d6fa3]",
    labelKey: "nav.notificationTypes.delivery",
  },
  support: {
    badge: "from-[#f4f0ff] to-[#e8ddff] text-[#6d4bb5] border-[#d8c5f4]",
    dot: "bg-[#6d4bb5]",
    labelKey: "nav.notificationTypes.support",
  },
  menu: {
    badge: "from-[#f6f1ff] to-[#ece1ff] text-[#7a56c2] border-[#dac7ff]",
    dot: "bg-[#7a56c2]",
    labelKey: "nav.notificationTypes.menu",
  },
};

const TYPE_ICONS = {
  "order-update": PackageCheck,
  payment: CreditCard,
  review: Star,
  delivery: PackageCheck,
  support: MessageCircle,
  menu: Utensils,
};

function getNotificationStyle(type) {
  return TYPE_STYLES[type] || TYPE_STYLES.menu;
}

export default function NotificationPopover({
  notifications,
  className = "",
  onNotificationClick,
  onClose,
}) {
  const { t } = useTranslation();
  const unreadCount = notifications.filter((item) => item.unread).length;

  return (
    <div
      className={`fixed left-3 right-3 top-[72px] z-50 w-auto max-w-none overflow-hidden rounded-[24px] border border-[#eadfd6] bg-[linear-gradient(180deg,#fffdfb_0%,#fff7f1_100%)] shadow-[0_22px_48px_rgba(38,24,16,0.16)] sm:absolute sm:left-auto sm:right-0 sm:top-[calc(100%+12px)] sm:w-[380px] sm:max-w-[calc(100vw-24px)] ${className}`.trim()}
    >
      <div className="flex items-center justify-between border-b border-[#f0e7df] px-5 py-4">
        <div>
          <p className="text-base font-semibold tracking-[-0.01em] text-[#1f1f1f]">
            {t("nav.notifications")}
          </p>
          <p className="mt-1 text-xs text-[#8d837a]">
            {t("nav.notificationSummary", { count: unreadCount })}
          </p>
        </div>
        <Link
          to="/client-dashboard/notifications"
          onClick={onClose}
          className="rounded-lg px-2 py-2 text-sm font-semibold text-[#c85e2f] transition hover:bg-[#fff1e8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#c85e2f]"
        >
          {t("nav.seeAllNotifications")}
        </Link>
      </div>

      <div className="max-h-[min(68vh,420px)] overflow-y-auto bg-transparent px-3 py-3 sm:max-h-[420px]">
        {notifications.length === 0 ? (
          <div className="rounded-[20px] border border-dashed border-[#eadfd6] bg-white/80 px-4 py-10 text-center">
            <p className="text-sm font-medium text-[#3a332d]">
              {t("nav.notificationsEmptyTitle")}
            </p>
            <p className="mt-1 text-xs leading-5 text-[#8d837a]">
              {t("nav.notificationsEmptyText")}
            </p>
          </div>
        ) : null}
        {notifications.map((notification, index) => (
          (() => {
            const style = getNotificationStyle(notification.type);
            const NotificationIcon = TYPE_ICONS[notification.type] || Bell;

            return (
              <article
                key={notification.id}
                onClick={() => onNotificationClick?.(notification)}
                className={[
                  "group relative flex items-start gap-3 rounded-[20px] border px-4 py-4 transition-all duration-200",
                  notification.unread
                    ? "border-[#efcdb7] bg-white shadow-[0_10px_28px_rgba(36,24,18,0.08)]"
                    : "border-[#f0e7df] bg-white/78",
                  onNotificationClick ? "cursor-pointer hover:border-[#dfb291]" : "",
                  index !== notifications.length - 1 ? "mb-3" : "",
                ].join(" ")}
              >
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-[16px] border bg-gradient-to-br ${style.badge}`}
                >
                  <NotificationIcon aria-hidden="true" size={21} strokeWidth={2} />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] bg-gradient-to-r ${style.badge}`}
                    >
                      {t(style.labelKey)}
                    </span>
                    <span className="text-[11px] font-medium text-[#9a9189]">
                      {notification.timeLabel}
                    </span>
                  </div>

                  <p className="mt-2 text-base font-semibold leading-6 tracking-[-0.01em] text-[#272727]">
                    {notification.title}
                  </p>
                  <p className="mt-1 pr-2 text-[13px] leading-5 text-[#6f6258] break-words">
                    {notification.message}
                  </p>
                  {notification.paymentDate || notification.transferReference ? (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {notification.paymentDate ? (
                        <span className="rounded-full bg-[#faf4ee] px-2.5 py-1 text-[11px] font-medium text-[#8a7568]">
                          {notification.paymentDate}
                        </span>
                      ) : null}
                      {notification.transferReference ? (
                        <span className="rounded-full bg-[#faf4ee] px-2.5 py-1 text-[11px] font-medium text-[#8a7568]">
                          {notification.transferReference}
                        </span>
                      ) : null}
                    </div>
                  ) : null}
                </div>

                {notification.unread ? (
                  <span
                    className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${style.dot} shadow-[0_0_0_6px_rgba(222,111,58,0.12)]`}
                  />
                ) : null}
              </article>
            );
          })()
        ))}
      </div>
    </div>
  );
}
