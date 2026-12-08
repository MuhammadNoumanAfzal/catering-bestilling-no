export function getTodayDateValue() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function normalizeTimeValue(timeValue) {
  const normalized = `${timeValue ?? ""}`.trim();
  const match = normalized.match(/^(\d{1,2}):(\d{2})$/);

  if (!match) {
    return null;
  }

  return Number.parseInt(match[1], 10) * 60 + Number.parseInt(match[2], 10);
}

const MENU_DAY_TO_INDEX = {
  su: 0,
  mo: 1,
  tu: 2,
  we: 3,
  th: 4,
  fr: 5,
  sa: 6,
};

const MENU_DAY_LABELS = {
  su: "Sunday",
  mo: "Monday",
  tu: "Tuesday",
  we: "Wednesday",
  th: "Thursday",
  fr: "Friday",
  sa: "Saturday",
};

function normalizeDateOnlyValue(dateValue) {
  const normalizedValue = `${dateValue ?? ""}`.trim();

  if (!normalizedValue) {
    return "";
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(normalizedValue)) {
    return normalizedValue;
  }

  const parsedDate = new Date(normalizedValue);
  if (Number.isNaN(parsedDate.getTime())) {
    return "";
  }

  const year = parsedDate.getFullYear();
  const month = String(parsedDate.getMonth() + 1).padStart(2, "0");
  const day = String(parsedDate.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function normalizeDateTimeValue(dateValue, timeValue = "") {
  const normalizedDate = normalizeDateOnlyValue(dateValue);
  const normalizedTime = `${timeValue ?? ""}`.trim();

  if (!normalizedDate || !/^\d{2}:\d{2}$/.test(normalizedTime)) {
    return null;
  }

  const [year, month, day] = normalizedDate.split("-").map(Number);
  const [hours, minutes] = normalizedTime.split(":").map(Number);
  const parsedDate = new Date(year, month - 1, day, hours, minutes, 0, 0);

  return Number.isNaN(parsedDate.getTime()) ? null : parsedDate;
}

function normalizeDateToDayIndex(dateValue) {
  const normalizedDate = normalizeDateOnlyValue(dateValue);

  if (!normalizedDate) {
    return null;
  }

  const [year, month, day] = normalizedDate.split("-").map(Number);
  const parsedDate = new Date(year, month - 1, day);

  if (Number.isNaN(parsedDate.getTime())) {
    return null;
  }

  return parsedDate.getDay();
}

function normalizeAvailableDays(availableDays = []) {
  return availableDays
    .map((day) => `${day ?? ""}`.trim().toLowerCase())
    .filter((day) => day in MENU_DAY_TO_INDEX);
}

function buildAvailableDaysLabel(availableDays = []) {
  const labels = normalizeAvailableDays(availableDays)
    .map((day) => MENU_DAY_LABELS[day])
    .filter(Boolean);

  return labels.join(", ");
}

export function getMenuAvailabilityError(menuLike, deliveryDate, deliveryTime = "") {
  const normalizedDate = normalizeDateOnlyValue(deliveryDate);

  if (!normalizedDate) {
    return "";
  }

  const itemName = `${menuLike?.title || menuLike?.name || "This menu"}`.trim();
  const normalizedAvailableDays = normalizeAvailableDays(
    menuLike?.availableDays || menuLike?.menuAvailability?.availableDays || [],
  );

  if (normalizedAvailableDays.length > 0) {
    const selectedDayIndex = normalizeDateToDayIndex(normalizedDate);
    const matchesDay = normalizedAvailableDays.some(
      (day) => MENU_DAY_TO_INDEX[day] === selectedDayIndex,
    );

    if (!matchesDay) {
      const availableDaysLabel = buildAvailableDaysLabel(normalizedAvailableDays);
      return availableDaysLabel
        ? `${itemName} is not available on the selected day. It can only be ordered on ${availableDaysLabel}.`
        : `${itemName} is not available on the selected day.`;
    }
  }

  const isAvailabilityWindowEnabled = Boolean(
    menuLike?.isAvailabilityWindowEnabled ??
      menuLike?.menuAvailability?.isAvailabilityWindowEnabled,
  );
  const availableFrom =
    menuLike?.availableFrom || menuLike?.menuAvailability?.availableFrom || "";
  const availableUntil =
    menuLike?.availableUntil || menuLike?.menuAvailability?.availableUntil || "";

  if (isAvailabilityWindowEnabled) {
    const normalizedStart = normalizeDateOnlyValue(availableFrom);
    const normalizedEnd = normalizeDateOnlyValue(availableUntil);

    if (normalizedStart && normalizedDate < normalizedStart) {
      return `${itemName} is not available before ${normalizedStart}.`;
    }

    if (normalizedEnd && normalizedDate > normalizedEnd) {
      return `${itemName} is not available after ${normalizedEnd}.`;
    }
  }

  const minLeadTimeHours = Number(
    menuLike?.minLeadTimeHours ?? menuLike?.menuAvailability?.minLeadTimeHours ?? 0,
  );
  const minLeadTimeDays = Number(
    menuLike?.minLeadTimeDays ?? menuLike?.menuAvailability?.minLeadTimeDays ?? 0,
  );
  const minimumNoticeHours = Math.max(
    minLeadTimeHours,
    minLeadTimeDays > 0 ? minLeadTimeDays * 24 : 0,
  );

  if (minimumNoticeHours > 0 && deliveryTime) {
    const selectedDateTime = normalizeDateTimeValue(normalizedDate, deliveryTime);

    if (selectedDateTime) {
      const earliestAllowedDateTime = new Date(
        Date.now() + minimumNoticeHours * 60 * 60 * 1000,
      );

      if (selectedDateTime.getTime() < earliestAllowedDateTime.getTime()) {
        return `${itemName} requires at least ${minimumNoticeHours} hours notice before delivery. Please choose a later date or time.`;
      }
    }
  }

  return "";
}

export function validateOrderSummaryBasics({
  deliveryDate,
  deliveryTime,
  personCount,
  minimumPersons = 1,
  t,
}) {
  const translate = typeof t === "function" ? t : null;
  const message = (key, fallback, options) =>
    translate ? translate(`orderValidation.${key}`, { defaultValue: fallback, ...options }) : fallback;
  const normalizedDate = `${deliveryDate ?? ""}`.trim();
  const normalizedTime = `${deliveryTime ?? ""}`.trim();
  const normalizedPersonCount = Math.max(
    Number(minimumPersons ?? 1) || 1,
    Number(personCount ?? 0) || 0,
  );

  if (!normalizedDate) {
    return message("selectDeliveryDate", "Please select a delivery date.");
  }

  if (normalizedDate < getTodayDateValue()) {
    return message("futureDeliveryDate", "Please select today or a future delivery date.");
  }

  if (!normalizedTime) {
    return message("selectDeliveryTime", "Please select a delivery time.");
  }

  if (normalizedDate === getTodayDateValue()) {
    const selectedMinutes = normalizeTimeValue(normalizedTime);

    if (selectedMinutes != null) {
      const now = new Date();
      const currentMinutes = now.getHours() * 60 + now.getMinutes();

      if (selectedMinutes < currentMinutes) {
        return message("futureDeliveryTimeToday", "Please select a future delivery time for today.");
      }
    }
  }

  if (normalizedPersonCount < (Number(minimumPersons ?? 1) || 1)) {
    return message("minimumPersonCount", `Person count must be at least ${minimumPersons}.`, { count: minimumPersons });
  }

  return "";
}

function isValidEmail(value) {
  const normalizedValue = `${value ?? ""}`.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedValue);
}

export function validateCheckoutForm({ formState, checkoutType, carts = [], t }) {
  const translate = typeof t === "function" ? t : null;
  const message = (key, fallback, options) =>
    translate ? translate(`orderValidation.${key}`, { defaultValue: fallback, ...options }) : fallback;
  if (formState && ['deliveryCountryCode','invoiceCountryCode'].some(key => formState[key] != null && formState[key] !== 'NO')) return message('norwayOnly','We only accept addresses in Norway.');
  const commonError = validateOrderSummaryBasics({
    deliveryDate: formState.date,
    deliveryTime: formState.time,
    deliveryAddress: formState.deliveryAddress,
    personCount: formState.personCount,
    minimumPersons: 1,
    t,
  });

  if (commonError) {
    return commonError;
  }

  if (!`${formState.deliveryAddress ?? ""}`.trim()) {
    return message("deliveryAddress", "Please enter the delivery address.");
  }

  if (!/^\d{4}$/.test(`${formState.deliveryPostalCode ?? ""}`.trim())) {
    return message("deliveryPostalCode", "Please enter the delivery postal code.");
  }

  const deliveryPostalCode = `${formState.deliveryPostalCode ?? ""}`.trim();
  if (deliveryPostalCode && Array.isArray(carts)) {
    const normalizedInput = deliveryPostalCode.replace(/\D/g, "");
    for (const cart of carts) {
      const vendor = cart?.vendor;
      if (vendor) {
        const servicePostalCodes = Array.isArray(vendor.servicePostalCodes)
          ? vendor.servicePostalCodes
          : [];

        if (servicePostalCodes.length > 0) {
          const isMatched = servicePostalCodes.some((candidate) => {
            const normalizedCandidate = `${candidate}`.replace(/\D/g, "");
            return normalizedCandidate === normalizedInput;
          });

          if (!isMatched) {
            return message("vendorPostalCodeUnavailable", `The vendor "${vendor.name}" does not deliver to postal code ${deliveryPostalCode}.`, { vendorName: vendor.name, postalCode: deliveryPostalCode });
          }
        }
      }
    }
  }

  if (!`${formState.deliveryCity ?? ""}`.trim()) {
    return message("deliveryCity", "Please enter the delivery city.");
  }

  if (!`${formState.invoiceAddress ?? ""}`.trim()) {
    return message("invoiceAddress", "Please enter the invoice address.");
  }

  if (!/^\d{4}$/.test(`${formState.invoicePostalCode ?? ""}`.trim())) {
    return message("invoicePostalCode", "Please enter the invoice postal code.");
  }

  if (!`${formState.invoiceCity ?? ""}`.trim()) {
    return message("invoiceCity", "Please enter the invoice city.");
  }

  if (!`${formState.phone ?? ""}`.trim()) {
    return message("phone", "Please enter the phone number.");
  }

  if (!isValidEmail(formState.email)) {
    return message("validEmail", "Please enter a valid email address.");
  }

  if (checkoutType === "corporate") {
    if (!`${formState.companyName ?? ""}`.trim()) {
      return message("companyName", "Firmanavn er påkrevd.");
    }

    if (!`${formState.organizationNumber ?? ""}`.trim()) {
      return message("organizationNumber", "Organisasjonsnummer er påkrevd.");
    }
  } else {
    if (!`${formState.firstName ?? ""}`.trim()) {
      return message("firstName", "Please enter the first name.");
    }

    if (!`${formState.lastName ?? ""}`.trim()) {
      return message("lastName", "Please enter the last name.");
    }
  }

  return "";
}
