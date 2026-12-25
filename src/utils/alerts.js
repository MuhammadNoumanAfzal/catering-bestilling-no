import { escapeHtml } from "./escapeHtml.js";
import Swal from "sweetalert2";
import i18n from "../i18n";
import { customerErrorMessage } from "./customerErrorMessage.js";

const BRAND_ORANGE = "#cf6e38";
const POPUP_BACKGROUND = "#fffaf6";
const TEXT_COLOR = "#201b17";

export function withBaseOptions(options) {
  return {
    background: POPUP_BACKGROUND,
    color: TEXT_COLOR,
    confirmButtonColor: BRAND_ORANGE,
    reverseButtons: true,
    ...options,
    ...(options.icon === "error" && options.text ? { text: customerErrorMessage(options.text) } : {}),
  };
}

export function showSuccessToast(title) {
  return Swal.fire(
    withBaseOptions({
      toast: true,
      position: "top-end",
      icon: "success",
      titleText: title,
      showConfirmButton: false,
      timer: 2200,
      timerProgressBar: true,
    }),
  );
}

export async function confirmCartDateChange(oldDate, newDate) {
  const isNo = /^(no|nb|nn)/i.test(i18n.resolvedLanguage || i18n.language || "");
  const result = await Swal.fire(
    withBaseOptions({
      icon: "question",
      title: isNo ? "Endre leveringsdato?" : "Change delivery date?",
      text: isNo
        ? `Handlekurven din har allerede varer for ${oldDate}. Vil du endre leveringsdatoen til ${newDate}?`
        : `Your cart currently has items for ${oldDate}. Do you want to change the delivery date for your cart to ${newDate}?`,
      showCancelButton: true,
      confirmButtonText: isNo ? "Ja" : "Yes",
      cancelButtonText: isNo ? "Nei" : "No",
    }),
  );
  return Boolean(result.isConfirmed);
}

export function showContactRequestSubmittedAlert() {
  return Swal.fire(
    withBaseOptions({
      icon: "success",
      title: i18n.t("alerts.requestSubmittedTitle"),
      text: i18n.t("alerts.requestSubmittedText"),
      confirmButtonText: i18n.t("alerts.okay"),
    }),
  );
}

export function showAuthErrorAlert(
  message,
  title = i18n.t("alerts.somethingWentWrong"),
) {
  return Swal.fire(
    withBaseOptions({
      icon: "error",
      titleText: title,
      text: message,
      confirmButtonText: i18n.t("alerts.tryAgain"),
    }),
  );
}

export function confirmRemoveItem(itemName) {
  return Swal.fire(
    withBaseOptions({
      icon: "warning",
      title: i18n.t("alerts.removeItemTitle"),
      text: itemName
        ? i18n.t("alerts.removeNamedItemText", { itemName })
        : i18n.t("alerts.removeGenericItemText"),
      showCancelButton: true,
      confirmButtonText: i18n.t("alerts.removeConfirm"),
      cancelButtonText: i18n.t("alerts.keepIt"),
      cancelButtonColor: "#d7cec6",
    }),
  );
}

export function confirmPlaceOrder() {
  return Swal.fire(
    withBaseOptions({
      icon: "question",
      title: i18n.t("alerts.placeOrderTitle"),
      text: i18n.t("alerts.placeOrderText"),
      showCancelButton: true,
      confirmButtonText: i18n.t("alerts.placeOrderConfirm"),
      cancelButtonText: i18n.t("alerts.notYet"),
      cancelButtonColor: "#d7cec6",
    }),
  );
}

export function confirmLogout() {
  return Swal.fire(
    withBaseOptions({
      icon: "question",
      title: i18n.t("alerts.logoutTitle"),
      text: i18n.t("alerts.logoutText"),
      showCancelButton: true,
      confirmButtonText: i18n.t("alerts.logoutConfirm"),
      cancelButtonText: i18n.t("alerts.staySignedIn"),
      cancelButtonColor: "#d7cec6",
    }),
  );
}

export function showOrderPlacedSuccess(vendorName) {
  return Swal.fire(
    withBaseOptions({
      icon: "success",
      title: i18n.t("alerts.orderPlacedTitle"),
      text: i18n.t("alerts.orderPlacedText", { vendorName }),
      didOpen: () => {
        const content = Swal.getHtmlContainer();
        if (content) content.style.whiteSpace = "pre-line";
      },
      confirmButtonText: i18n.t("alerts.continue"),
    }),
  );
}

export function showDeliveredReviewPrompt(vendorName) {
  return Swal.fire(
    withBaseOptions({
      icon: "success",
      title: i18n.t("alerts.reviewDeliveredTitle"),
      text: i18n.t("alerts.reviewDeliveredText", {
        vendorName: vendorName || i18n.t("alerts.thisVendor"),
      }),
      showCancelButton: true,
      confirmButtonText: i18n.t("alerts.reviewDeliveredConfirm"),
      cancelButtonText: i18n.t("alerts.notNow"),
      cancelButtonColor: "#d7cec6",
    }),
  );
}

export function promptSignInRequired({
  title = i18n.t("alerts.signInRequiredTitle"),
  text = i18n.t("alerts.signInRequiredText"),
} = {}) {
  return Swal.fire(
    withBaseOptions({
      icon: "info",
      titleText: title,
      text,
      showCancelButton: true,
      showDenyButton: true,
      confirmButtonText: i18n.t("alerts.signIn"),
      denyButtonText: i18n.t("alerts.createAccount"),
      cancelButtonText: i18n.t("alerts.notNow"),
      cancelButtonColor: "#d7cec6",
      denyButtonColor: "#f0b79e",
    }),
  );
}

export function showNoVendorsAlert(locationLabel) {
  return Swal.fire(
    withBaseOptions({
      icon: "info",
      title: i18n.t("alerts.noVendorsTitle"),
      text: locationLabel
        ? i18n.t("alerts.noVendorsTextWithLocation", { locationLabel })
        : i18n.t("alerts.noVendorsText"),
      confirmButtonText: i18n.t("alerts.okay"),
    }),
  );
}

export function showNoProductsAlert() {
  return Swal.fire(
    withBaseOptions({
      icon: "info",
      title: i18n.t("alerts.noProductsTitle"),
      text: i18n.t("alerts.noProductsText"),
      confirmButtonText: i18n.t("alerts.okay"),
    }),
  );
}

export function showMenuUnavailableAlert({
  menuTitle,
  message,
  availableDaysLabel = "",
}) {
  const safeTitle = menuTitle || i18n.t("alerts.thisMenu");
  const subtitle = availableDaysLabel
    ? i18n.t("alerts.availableOn", { availableDaysLabel })
    : i18n.t("alerts.chooseAnotherDate");

  return Swal.fire(
    withBaseOptions({
      icon: "warning",
      title: i18n.t("alerts.menuUnavailableTitle"),
      confirmButtonText: i18n.t("alerts.chooseAnotherDate"),
      html: `
        <div style="text-align:left;padding-top:6px">
          <div style="margin-bottom:12px;border:1px solid #f1ddcf;background:#fff4ec;border-radius:16px;padding:14px 16px">
            <div style="font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#cf6e38;margin-bottom:6px">
              ${escapeHtml(subtitle)}
            </div>
            <div style="font-size:20px;font-weight:800;color:#201b17;line-height:1.25">
              ${escapeHtml(safeTitle)}
            </div>
          </div>
          <div style="font-size:15px;line-height:1.6;color:#5b4d42">
            ${escapeHtml(message)}
          </div>
        </div>
      `,
    }),
  );
}

function formatClosureDate(dateValue) {
  const parsedDate = new Date(dateValue);

  if (Number.isNaN(parsedDate.getTime())) {
    return dateValue || "";
  }

  return parsedDate.toLocaleDateString(
    i18n.language === "no" ? "nb-NO" : "en-US",
    {
      month: "short",
      day: "numeric",
      year: "numeric",
    },
  );
}

export function showVendorClosureAlert({
  vendorName,
  selectedDate,
  closureReason,
  closureStartDate,
  closureEndDate,
}) {
  const dateLabel = formatClosureDate(selectedDate);
  const startLabel = formatClosureDate(closureStartDate);
  const endLabel = formatClosureDate(closureEndDate);
  const isSingleDayClosure = Boolean(startLabel) && startLabel === endLabel;
  const rangeLabel = isSingleDayClosure
    ? startLabel
    : [startLabel, endLabel].filter(Boolean).join(" - ");

  return Swal.fire(
    withBaseOptions({
      icon: "warning",
      title: i18n.t("alerts.vendorClosedTitle"),
      confirmButtonText: i18n.t("alerts.chooseAnotherDate"),
      html: `
        <div style="text-align:left;padding-top:6px">
          <div style="margin-bottom:12px;border:1px solid #f1ddcf;background:#fff4ec;border-radius:16px;padding:14px 16px">
            <div style="font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#cf6e38;margin-bottom:6px">
              ${escapeHtml(vendorName || i18n.t("alerts.thisVendor"))}
            </div>
            <div style="font-size:20px;font-weight:800;color:#201b17;line-height:1.25">
              ${escapeHtml(dateLabel || i18n.t("alerts.selectedDateUnavailable"))}
            </div>
          </div>
          <div style="font-size:15px;line-height:1.6;color:#5b4d42">
            ${
              closureReason
                ? `${escapeHtml(i18n.t("alerts.closedReason", { closureReason }))}<br /><br />`
                : ""
            }
            ${
              rangeLabel
                ? escapeHtml(i18n.t("alerts.vendorNotAcceptingRange", { rangeLabel }))
                : escapeHtml(i18n.t("alerts.vendorNotAcceptingSelectedDate"))
            }
          </div>
        </div>
      `,
    }),
  );
}
