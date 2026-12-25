import {
  FiCalendar,
  FiChevronDown,
  FiMapPin,
  FiSearch,
  FiX,
} from "react-icons/fi";
import { useTranslation } from "react-i18next";
import DeliveryDatePopover from "./DeliveryDatePopover";
import EventDetailsPopover from "./EventDetailsPopover";

export default function CommonNavbarFilters({
  calendarMonth,
  vendorBookingDates,
  vendorDateMinimum,
  dateAvailabilityUnknown,
  noticeTimeInvalid,
  deliveryLabel,
  draftAttendeeCount,
  draftAttendeeInput,
  draftDate,
  draftEventName,
  draftTime,
  eventLabel,
  hasDeliverySelection,
  hasEventSelection,
  locationValue,
  onApplyDelivery,
  onApplyEvent,
  onClearDelivery,
  onClearEvent,
  onAttendeeChange,
  onAttendeeInputChange,
  onDateSelect,
  onEventNameChange,
  onLocationChange,
  onLocationClear,
  onMonthChange,
  onSearchChange,
  onSearchSubmit,
  onTimeSelect,
  openDropdown,
  searchValue,
  setSearchValue,
  toggleDropdown,
}) {
  const { t } = useTranslation();

  return (
    <div className="flex min-w-0 items-center gap-2 xl:gap-4">
      <div className="relative min-w-0 flex-1">
        <div className="flex min-h-10 min-w-0 items-center rounded-full border border-[#d9d1c7] bg-white px-2">
          <label className="flex h-full items-center gap-1.5 text-[16px] font-semibold leading-none text-black">
            <FiMapPin
              className={`text-[14px] ${
                locationValue.trim() ? "text-[#CF3A00]" : "text-[#8f8f8f]"
              }`}
            />
            <input
              type="text"
              value={locationValue}
              onChange={(event) => onLocationChange(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  onSearchSubmit?.();
                }
              }}
              placeholder={t("nav.enterLocation")}
              className="w-[120px] bg-transparent text-[14px] font-semibold leading-normal text-black outline-none placeholder:font-semibold placeholder:text-black placeholder:opacity-100 xl:w-[150px]"
            />
          </label>

          {locationValue.trim() ? (
            <button
              type="button"
              onClick={onLocationClear}
              className="mr-1 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[#a7a099] transition hover:bg-[#f5eee7] hover:text-[#CF3A00]"
              aria-label={t("nav.clearLocation")}
            >
              <FiX className="text-[11px]" />
            </button>
          ) : null}

          <div className="h-4  w-px bg-[#e3ddd6]" />

          <button
            type="button"
            onClick={() => toggleDropdown("delivery")}
            className={`flex min-h-10 min-w-[155px] cursor-pointer items-center justify-between gap-2 px-2.5 text-[14px] font-semibold leading-normal transition xl:min-w-[190px] xl:gap-3 xl:px-3 ${
              openDropdown === "delivery" || hasDeliverySelection
                ? "text-[#CF3A00]"
                : "text-black"
            }`}
          >
            <span className="flex min-w-0 flex-1 items-center gap-1.5">
              <FiCalendar
                className={`text-[14px] ${
                  openDropdown === "delivery" || hasDeliverySelection
                    ? "text-[#CF3A00]"
                    : "text-[#8f8f8f]"
                }`}
              />
              <span className="whitespace-nowrap text-[14px] font-semibold leading-normal">
                {deliveryLabel}
              </span>
            </span>
            <FiChevronDown
              className={`shrink-0 text-[10px] ${
                openDropdown === "delivery" || hasDeliverySelection
                  ? "text-[#CF3A00]"
                  : "text-[#8f8f8f]"
              }`}
            />
          </button>

          {hasDeliverySelection ? (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onClearDelivery?.();
              }}
              className="mr-1 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[#a7a099] transition hover:bg-[#f5eee7] hover:text-[#CF3A00]"
              aria-label={t("nav.clearDeliveryFilter")}
            >
              <FiX className="text-[11px]" />
            </button>
          ) : null}

          <div className="h-4 w-px bg-[#e3ddd6]" />

          <button
            type="button"
            onClick={() => toggleDropdown("event")}
            className={`flex min-h-10 min-w-[160px] cursor-pointer items-center justify-between gap-2 px-2.5 text-[14px] font-semibold leading-normal transition xl:min-w-[190px] xl:gap-3 xl:px-3 ${
              openDropdown === "event" || hasEventSelection
                ? "text-[#CF3A00]"
                : "text-black"
            }`}
          >
            <span className="max-w-[220px] truncate whitespace-nowrap text-[14px] font-semibold leading-normal" title={eventLabel}>
              {eventLabel}
            </span>
            <FiChevronDown
              className={`shrink-0 text-[10px] ${
                openDropdown === "event" || hasEventSelection
                  ? "text-[#CF3A00]"
                  : "text-[#8f8f8f]"
              }`}
            />
          </button>

          {hasEventSelection ? (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onClearEvent?.();
              }}
              className="ml-1 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[#a7a099] transition hover:bg-[#f5eee7] hover:text-[#CF3A00]"
              aria-label={t("nav.clearEventFilter")}
            >
              <FiX className="text-[11px]" />
            </button>
          ) : null}
        </div>

        {openDropdown === "delivery" ? (
          <DeliveryDatePopover
            calendarMonth={calendarMonth}
            vendorBookingDates={vendorBookingDates}
            vendorDateMinimum={vendorDateMinimum}
            dateAvailabilityUnknown={dateAvailabilityUnknown}
            noticeTimeInvalid={noticeTimeInvalid}
            draftDate={draftDate}
            draftTime={draftTime}
            onApply={onApplyDelivery}
            onClear={onClearDelivery}
            onDateSelect={onDateSelect}
            onMonthChange={onMonthChange}
            onTimeSelect={onTimeSelect}
          />
        ) : null}

        {openDropdown === "event" ? (
          <EventDetailsPopover
            attendeeCount={draftAttendeeCount}
            attendeeInput={draftAttendeeInput}
            eventName={draftEventName}
            onApply={onApplyEvent}
            onClear={onClearEvent}
            onAttendeeChange={onAttendeeChange}
            onAttendeeInputChange={onAttendeeInputChange}
            onEventNameChange={onEventNameChange}
          />
        ) : null}
      </div>

      <div className="flex h-10 w-[190px] shrink-0 items-center rounded-full border border-[#ddd6cd] bg-white pl-3 pr-1 xl:w-[230px]">
        <input
          type="text"
          value={searchValue}
          onChange={(event) => onSearchChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              onSearchSubmit?.();
            }
          }}
          placeholder={t("nav.searchRestaurants")}
          className="min-w-0 w-full bg-transparent text-[14px] font-semibold leading-normal text-black outline-none placeholder:font-semibold placeholder:text-black placeholder:opacity-100"
        />

        {searchValue ? (
          <button
            type="button"
            onClick={() => setSearchValue("")}
            className="inline-flex h-5 w-5 shrink-0 items-center justify-center text-[#a7a099]"
            aria-label={t("nav.clearSearch")}
          >
            <FiX className="text-[11px]" />
          </button>
        ) : null}

        <button
          type="button"
          onClick={onSearchSubmit}
          className="ml-1 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#c85f33] text-white"
          aria-label={t("nav.searchAction")}
        >
          <FiSearch className="text-[16px]" />
        </button>
      </div>
    </div>
  );
}
