import {modificationRetryKey} from '../../order/api/modificationSubmission.js';
import {notifyOrderChanged} from "../../order/api/modificationPricing.js";
import { useEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useLocation, useMatch, useNavigate, useParams } from "react-router-dom";
import { FiSearch } from "react-icons/fi";
import { useTranslation } from "react-i18next";
import { showAuthErrorAlert, showSuccessToast } from "../../../utils/alerts";
import { ModifyOrderModal } from "../../order";
import { fetchInvoices } from "../invoicesSlice";
import {
  approveVendorOrderAdjustment,
  mapOrderToModifyForm,
  rejectVendorOrderAdjustment,
  submitOrderModification,
} from "../../order/api/orderModificationService";
import OrderDateFilter from "../components/orders/OrderDateFilter";
import OrderDetailsModal from "../components/orders/OrderDetailsModal";
import OrderChangeRequestModal from "../components/orders/OrderChangeRequestModal";
import OrderStatusSummaryCard from "../components/orders/OrderStatusSummaryCard";
import OrdersPagination from "../components/orders/OrdersPagination";
import OrdersTable from "../components/orders/OrdersTable";
import OrdersLoadingState from "../components/orders/OrdersLoadingState";
import {
  clearSelectedOrderDetail,
  fetchClientOrderDetail,
  fetchClientOrders,
} from "../ordersSlice";
import {
  getRangeDays,
  getOrderLifecycle,
  isActiveOrder,
  isOrderDateValid,
  normalizeOrderStatus,
  ORDER_TABS,
  ORDER_VIEW_TABS,
  PAGE_SIZE,
  parseOrderDate,
} from "../components/orders/orderUtils";

function normalizeRouteOrderId(value) {
  return `${value ?? ""}`.replace(/^#/, "");
}

function OrdersErrorState({ message, onRetry }) {
  const { t } = useTranslation();
  return (
    <div className="rounded-[24px] border border-[#f1c8bb] bg-[#fff5f1] p-6 text-center shadow-[0_12px_24px_rgba(32,32,32,0.04)]">
      <h2 className="text-lg font-semibold text-[#3a2218]">
        {t("vendorPanel.orders.loadErrorTitle")}
      </h2>
      <p className="mt-2 text-sm text-[#8a5642]">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-5 rounded-full bg-[#cf5c2f] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#b94f26]"
      >
        {t("alerts.tryAgain")}
      </button>
    </div>
  );
}

export default function VendorOrdersPage() {
  const adjustmentAttempts=useRef(new Map());
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const dashboardModifyMatch = useMatch("/client-dashboard/orders/:orderId/modify");
  const orderModifyMatch = useMatch("/orders/:orderId/modify");
  const isModifyPage = Boolean(dashboardModifyMatch || orderModifyMatch);
  const { orderId: routeOrderId } = useParams();
  const autoOpenReview = new URLSearchParams(location.search).get("action") === "review";
  const fromOrderConfirmation = Boolean(location.state?.fromOrderConfirmation);
  const openOrderId = routeOrderId || location.state?.openOrderId;
  const [activeView, setActiveView] = useState("active");
  const [selectedTabs, setSelectedTabs] = useState([]);
  const [searchValue, setSearchValue] = useState("");
  const [selectedRange, setSelectedRange] = useState("all-time");
  const [customDateRange, setCustomDateRange] = useState({
    from: "",
    to: "",
  });
  const [isDateMenuOpen, setIsDateMenuOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [isChangeRequestOpen, setIsChangeRequestOpen] = useState(false);
  const [isModifySaving, setIsModifySaving] = useState(false);
  const [isResolvingVendorAdjustment, setIsResolvingVendorAdjustment] = useState(false);
  const [isPrimingCompletedOrder, setIsPrimingCompletedOrder] = useState(fromOrderConfirmation);
  const [modifyError, setModifyError] = useState("");
  const dateMenuRef = useRef(null);
  const openedRouteOrderRef = useRef(null);

  const dispatch = useDispatch();
  const {
    orders,
    isLoading,
    error,
    selectedOrderDetail,
    selectedOrderDetailStatus,
    selectedOrderDetailError,
  } = useSelector((state) => state.orders);
  const normalizedOrders = Array.isArray(orders) ? orders : [];

  useEffect(() => {
    if (!routeOrderId && location.state?.openOrderId) {
      navigate(`/client-dashboard/orders/${encodeURIComponent(location.state.openOrderId)}${location.search}`, { replace: true });
    }
  }, [routeOrderId, location.state, location.search, navigate]);

  useEffect(() => {
    if (!openOrderId || (!routeOrderId && normalizedOrders.length === 0) || selectedOrder) {
      return;
    }

    const normalizedOpenOrderId = normalizeRouteOrderId(openOrderId);

    if (openedRouteOrderRef.current === normalizedOpenOrderId) {
      return;
    }
    const matchingOrder = normalizedOrders.find(
      (order) => normalizeRouteOrderId(order.rawId || order.id) === normalizedOpenOrderId,
    );

    if (!matchingOrder && !routeOrderId) {
      return;
    }

    openedRouteOrderRef.current = normalizedOpenOrderId;
    setIsChangeRequestOpen(false);
    setSelectedOrder(matchingOrder || { rawId: normalizedOpenOrderId, id: normalizedOpenOrderId });
    dispatch(clearSelectedOrderDetail());
    dispatch(fetchClientOrderDetail(matchingOrder?.rawId || matchingOrder?.id || normalizedOpenOrderId));
  }, [dispatch, normalizedOrders, openOrderId, routeOrderId, selectedOrder]);

  useEffect(() => {
    if (!routeOrderId || isModifyPage || !selectedOrderDetail || isResolvingVendorAdjustment) return;
    let pending = false;
    const refreshDetail = () => {
      if (pending || document.visibilityState !== "visible") return;
      pending = true;
      dispatch(fetchClientOrderDetail({orderId: routeOrderId, silent: true})).finally(() => { pending = false; });
    };
    const timer = window.setInterval(refreshDetail, 10000);
    window.addEventListener("focus", refreshDetail);
    document.addEventListener("visibilitychange", refreshDetail);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", refreshDetail); document.removeEventListener("visibilitychange", refreshDetail); };
  }, [dispatch, routeOrderId, isModifyPage, Boolean(selectedOrderDetail), isResolvingVendorAdjustment]);

  useEffect(() => {
    const requests = [];
    let isMounted = true;
    let pending = false;

    const wait = (milliseconds) =>
      new Promise((resolve) => {
        window.setTimeout(resolve, milliseconds);
      });

    const loadOrders = (options) => {
      const request = dispatch(fetchClientOrders(options));
      requests.push(request);
      return request;
    };

    const initialLoad = async () => {
      pending = true;
      if (fromOrderConfirmation) {
        setIsPrimingCompletedOrder(true);
      }

      try {
        let action = await loadOrders();
        const shouldRetryFreshOrder =
          fromOrderConfirmation &&
          fetchClientOrders.fulfilled.match(action) &&
          (action.payload?.orders?.length ?? 0) === 0;

        if (shouldRetryFreshOrder) {
          await wait(700);
          if (!isMounted) return;
          action = await loadOrders();
        }
      } finally {
        pending = false;
        if (isMounted) {
          setIsPrimingCompletedOrder(false);
        }
      }
    };

    initialLoad();

    const refresh = () => {
      if (pending || document.visibilityState !== "visible") return;
      pending = true;
      const request = loadOrders({ silent: true });
      request.finally(() => { pending = false; });
    };
    const timer = window.setInterval(refresh, 10000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      isMounted = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
      requests.forEach((request) => request.abort());
    };
  }, [dispatch, fromOrderConfirmation]);

  useEffect(() => {
    function handleClickOutside(event) {
      if (dateMenuRef.current && !dateMenuRef.current.contains(event.target)) {
        setIsDateMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const referenceDate = useMemo(() => {
    const validDates = normalizedOrders
      .map((order) => order.eventDateRaw || order.createdOnRaw || order.date)
      .filter(isOrderDateValid)
      .map((dateValue) => parseOrderDate(dateValue).getTime());

    if (validDates.length === 0) {
      return new Date();
    }

    return new Date(Math.max(...validDates));
  }, [normalizedOrders]);

  const dateFilteredOrders = useMemo(() => {
    const rangeDays = getRangeDays(selectedRange);

    return normalizedOrders.filter((order) => {
      const orderDateSource = order.eventDateRaw || order.createdOnRaw || order.date;
      const orderDate = parseOrderDate(orderDateSource);
      const hasValidOrderDate = !Number.isNaN(orderDate.getTime());
      let matchesRange = true;

      if (selectedRange === "this-year" && hasValidOrderDate) {
        matchesRange = orderDate.getFullYear() === referenceDate.getFullYear();
      } else if (selectedRange === "custom-date") {
        if (customDateRange.from && customDateRange.to && hasValidOrderDate) {
          const fromDate = new Date(`${customDateRange.from}T00:00:00`);
          const toDate = new Date(`${customDateRange.to}T23:59:59`);
          matchesRange = orderDate >= fromDate && orderDate <= toDate;
        }
      } else if (rangeDays !== null && hasValidOrderDate) {
        const diffInDays = Math.floor(
          (referenceDate.getTime() - orderDate.getTime()) /
            (1000 * 60 * 60 * 24),
        );
        matchesRange = diffInDays >= 0 && diffInDays <= rangeDays;
      }

      return matchesRange;
    });
  }, [
    customDateRange,
    normalizedOrders,
    referenceDate,
    selectedRange,
  ]);

  const searchedOrders = useMemo(() => {
    const query = searchValue.trim().toLowerCase();

    if (!query) {
      return dateFilteredOrders;
    }

    return dateFilteredOrders.filter((order) =>
      [
        order.id,
        order.vendor,
        order.eventName,
        order.date,
        order.status,
        order.location,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query),
    );
  }, [dateFilteredOrders, searchValue]);

  const filteredOrders = useMemo(
    () => searchedOrders.filter((order) => {
      const orderDateSource = order.eventDateRaw || order.createdOnRaw || order.date;
      const orderLifecycle =
        order.lifecycle ||
        getOrderLifecycle(order.status, order.eventDateRaw || orderDateSource);
      const matchesView =
        activeView === "active"
          ? isActiveOrder(order.status, order.eventDateRaw || orderDateSource)
          : true;
      const matchesTab =
        selectedTabs.length === 0 || selectedTabs.includes("all")
          ? true
          : selectedTabs.includes(orderLifecycle) ||
            selectedTabs.includes(normalizeOrderStatus(order.status));

      return matchesView && matchesTab;
    }),
    [activeView, searchedOrders, selectedTabs],
  );
  const filteredStatusSummary = useMemo(() => {
    const getLifecycle = (order) =>
      getOrderLifecycle(
        order.status,
        order.eventDateRaw || order.createdOnRaw || order.date,
      );

    return [
      {
        labelKey: "vendorPanel.dashboard.totalOrders",
        value: filteredOrders.length,
      },
      {
        labelKey: "vendorPanel.orders.completed",
        value: filteredOrders.filter((order) => getLifecycle(order) === "completed").length,
      },
      {
        labelKey: "vendorPanel.orders.scheduled",
        value: filteredOrders.filter((order) => getLifecycle(order) === "scheduled").length,
      },
      {
        labelKey: "vendorPanel.orders.drafts",
        value: filteredOrders.filter((order) => getLifecycle(order) === "draft").length,
      },
    ];
  }, [filteredOrders]);
  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / PAGE_SIZE));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const visibleOrders = filteredOrders.slice(
    (safeCurrentPage - 1) * PAGE_SIZE,
    safeCurrentPage * PAGE_SIZE,
  );
  const startIndex =
    filteredOrders.length === 0 ? 0 : (safeCurrentPage - 1) * PAGE_SIZE + 1;
  const endIndex = Math.min(safeCurrentPage * PAGE_SIZE, filteredOrders.length);
  const activeOrdersCount = searchedOrders.filter((order) =>
    isActiveOrder(order.status, order.eventDateRaw || order.createdOnRaw || order.date),
  ).length;
  const recentOrdersCount = searchedOrders.length;
  const hasActiveFilters =
    searchValue.trim() !== "" ||
    selectedRange !== "all-time" ||
    selectedTabs.length > 0 ||
    activeView !== "recent";

  useEffect(() => {
    if (currentPage !== safeCurrentPage) {
      setCurrentPage(safeCurrentPage);
    }
  }, [currentPage, safeCurrentPage]);

  function handleTabChange(tab) {
    setSelectedTabs((current) => {
      if (tab === "all") {
        return [];
      }

      const nextTabs = current.includes(tab)
        ? current.filter((item) => item !== tab)
        : [...current.filter((item) => item !== "all"), tab];

      return nextTabs;
    });
    setCurrentPage(1);
  }

  function handleViewChange(view) {
    setActiveView(view);
    setSelectedTabs((current) => {
      if (view !== "active") {
        return current.filter((tab) => tab !== "all");
      }

      const allowedTabs = ["draft", "scheduled"];
      return current.filter((tab) => allowedTabs.includes(tab));
    });
    setCurrentPage(1);
  }

  function handleSearchChange(event) {
    setSearchValue(event.target.value);
    setCurrentPage(1);
  }

  function handleResetFilters() {
    setActiveView("recent");
    setSelectedTabs([]);
    setSearchValue("");
    setSelectedRange("all-time");
    setCustomDateRange({ from: "", to: "" });
    setIsDateMenuOpen(false);
    setCurrentPage(1);
  }

  function handleOpenDetails(order) {
    navigate(`/client-dashboard/orders/${encodeURIComponent(order.rawId || order.id)}`);
  }

  function handleViewChangeRequest(order) {
    setSelectedOrder(order);
    setIsChangeRequestOpen(true);
    dispatch(fetchClientOrderDetail(order.rawId || order.id));
  }

  function handleCloseDetails() {
    setIsChangeRequestOpen(false);
    setModifyError("");
    setSelectedOrder(null);
    dispatch(clearSelectedOrderDetail());
    if (routeOrderId) navigate("/client-dashboard/orders");
  }

  async function handleModifySave(nextValues) {
    const targetOrder = selectedOrderDetail || selectedOrder;
    const orderId = targetOrder?.rawId || targetOrder?.orderId || targetOrder?.id;

    if (!orderId) {
      await showAuthErrorAlert(
        t("modifyOrder.invalidIdMessage"),
        t("modifyOrder.failedTitle"),
      );
      return;
    }

    setIsModifySaving(true);
    setModifyError("");

    try {
      const result = await submitOrderModification({
        orderId,
        status: targetOrder?.status || "",
        ...nextValues,
      });
      await Promise.all([
        dispatch(fetchClientOrders()),
        dispatch(fetchClientOrderDetail(orderId)),
        dispatch(fetchInvoices()),
      ]);
      notifyOrderChanged(orderId);
      await showSuccessToast(result.message);
      if (isModifyPage) navigate(`/client-dashboard/orders/${encodeURIComponent(orderId)}`, { replace: true });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : t("modifyOrder.saveFailed");
      setModifyError(message);
      await showAuthErrorAlert(message, t("modifyOrder.failedTitle"));
    } finally {
      setIsModifySaving(false);
    }
  }

  async function refreshOrdersState(orderId) {
    await Promise.all([
      dispatch(fetchClientOrders()),
      dispatch(fetchClientOrderDetail(orderId)),
    ]);
    notifyOrderChanged(orderId);
  }

  async function handleApproveVendorChanges() {
    const targetOrder = selectedOrderDetail || selectedOrder;
    const adjustmentId = targetOrder?.pendingVendorAdjustment?.id;
    const orderId = targetOrder?.rawId || targetOrder?.orderId || targetOrder?.id;

    if (!adjustmentId || !orderId) {
      return;
    }

    setIsResolvingVendorAdjustment(true);

    try {
      const result = await approveVendorOrderAdjustment({
        adjustmentId,expectedInvoiceRevision:targetOrder.invoiceRevision,idempotencyKey:modificationRetryKey(adjustmentAttempts.current,{action:'approve',adjustmentId,revision:targetOrder.invoiceRevision}),
        note: "Customer approved the vendor adjustment.",
      });
      await refreshOrdersState(orderId);
      await showSuccessToast(result.message);
    } catch (error) {
      await showAuthErrorAlert(
        error instanceof Error ? error.message : "Unable to approve the vendor changes.",
      );
    } finally {
      setIsResolvingVendorAdjustment(false);
    }
  }

  async function handleRejectVendorChanges() {
    const targetOrder = selectedOrderDetail || selectedOrder;
    const adjustmentId = targetOrder?.pendingVendorAdjustment?.id;
    const orderId = targetOrder?.rawId || targetOrder?.orderId || targetOrder?.id;

    if (!adjustmentId || !orderId) {
      return;
    }

    setIsResolvingVendorAdjustment(true);

    try {
      const result = await rejectVendorOrderAdjustment({
        adjustmentId,expectedInvoiceRevision:targetOrder.invoiceRevision,idempotencyKey:modificationRetryKey(adjustmentAttempts.current,{action:'reject',adjustmentId,revision:targetOrder.invoiceRevision}),
        reason: "Customer rejected the vendor adjustment.",
      });
      await refreshOrdersState(orderId);
      await showSuccessToast(result.message);
    } catch (error) {
      await showAuthErrorAlert(
        error instanceof Error ? error.message : "Unable to reject the vendor changes.",
      );
    } finally {
      setIsResolvingVendorAdjustment(false);
    }
  }

  if (!routeOrderId && (isLoading || isPrimingCompletedOrder) && normalizedOrders.length === 0) {
    return (
      <OrdersLoadingState rows={5} columns={7} />
    );
  }

  if (!routeOrderId && error) {
    return (
      <OrdersErrorState
        message={error}
        onRetry={() => dispatch(fetchClientOrders())}
      />
    );
  }

  return (
    <div className="space-y-6">
      {!routeOrderId && <><section>
        <h1 className="type-h2 text-[#191919]">{t("vendorPanel.nav.orders")}</h1>
        <p className="mt-2 type-para text-[#635b53]">
          {t("vendorPanel.orders.description")}
        </p>
      </section>

      <section>
        <h2 className="type-h3 font-extrabold text-[#121212]">{t("vendorPanel.orders.quickStatus")}</h2>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          {filteredStatusSummary.map((item, index) => (
            <OrderStatusSummaryCard key={`${item.labelKey}-${index}`} {...item} />
          ))}
        </div>
      </section>

      <section className="rounded-[24px] border border-[#ddd4cb] bg-[linear-gradient(180deg,#fffdfb_0%,#ffffff_100%)] p-3 shadow-[0_18px_40px_rgba(28,28,28,0.07)] sm:p-4 md:rounded-[28px] md:p-6">
        <div className="rounded-[20px] border border-[#efe4db] bg-[linear-gradient(180deg,#fffaf6_0%,#fffdfb_100%)] p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] sm:p-4 md:rounded-[24px]">
          <div className="flex flex-col gap-4 border-b border-[#ece4dc] pb-5">
            <div className="hide-scrollbar overflow-x-auto">
              <div className="flex min-w-max items-center gap-3 pr-1">
                {ORDER_VIEW_TABS.map((tab) => {
                  const isActive = tab.value === activeView;
                  const count =
                    tab.value === "active"
                      ? activeOrdersCount
                      : recentOrdersCount;

                  return (
                    <button
                      key={tab.value}
                      type="button"
                      onClick={() => handleViewChange(tab.value)}
                      className={[
                        "inline-flex cursor-pointer items-center gap-2.5 rounded-full border px-5 py-3 text-sm font-semibold shadow-[0_6px_16px_rgba(31,19,8,0.04)] transition",
                        isActive
                          ? "border-[#f0b79e] bg-[linear-gradient(180deg,#fff1e8_0%,#ffe7da_100%)] text-[#cf5c2f]"
                          : "border-[#e5dad0] bg-white text-[#3c352f] hover:bg-[#faf5f0]",
                      ].join(" ")}
                    >
                      <span>{t(tab.labelKey)}</span>
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs ${
                          isActive
                            ? "bg-[#cf6e38] text-white"
                            : "bg-[#f7efe8] text-[#7a7067]"
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}

                {(activeView === "active"
                  ? ORDER_TABS.filter(
                      (tab) =>
                        tab.value === "all" ||
                        tab.value === "draft" ||
                        tab.value === "scheduled",
                    )
                  : ORDER_TABS
                ).map((tab) => {
                  const isActive =
                    tab.value === "all"
                      ? activeView !== "active" && selectedTabs.length === 0
                      : selectedTabs.includes(tab.value);

                  return (
                    <button
                      key={tab.value}
                      type="button"
                      onClick={() => handleTabChange(tab.value)}
                      className={[
                        "min-w-[118px] rounded-full cursor-pointer border px-5 py-2.5 text-sm font-semibold transition",
                        isActive
                          ? "border-[#f0b79e] bg-[#ffe7da] text-[#cf5c2f] shadow-[0_8px_18px_rgba(207,110,56,0.12)]"
                          : "border-[#ddd4cb] bg-white text-[#1f1f1f] hover:bg-[#faf7f3]",
                      ].join(" ")}
                    >
                      {t(tab.labelKey)}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-3 rounded-[18px] bg-white/90 p-2.5 sm:rounded-[22px] sm:p-3 lg:flex-row lg:items-center lg:justify-between">
              <label className="flex w-full items-center gap-2.5 rounded-full border border-[#eadfd5] bg-[#fcfaf8] px-4 py-3 text-sm text-[#7a7a7a] shadow-[0_6px_16px_rgba(31,19,8,0.04)] lg:max-w-[360px]">
                <FiSearch className="text-[15px] text-[#b08b75]" />
                <input
                  value={searchValue}
                  onChange={handleSearchChange}
                  placeholder={t("vendorPanel.orders.searchPlaceholder")}
                  className="type-subpara w-full bg-transparent text-[#242424] outline-none placeholder:text-[#aaaaaa]"
                />
              </label>

              <div className="flex w-full flex-col gap-2 sm:flex-row sm:justify-end">
                <OrderDateFilter
                  customDateRange={customDateRange}
                  defaultRange="all-time"
                  isOpen={isDateMenuOpen}
                  menuRef={dateMenuRef}
                  onSelect={(value) => {
                    setSelectedRange(value);
                    setCurrentPage(1);
                    if (value !== "custom-date") {
                      setIsDateMenuOpen(false);
                    }
                  }}
                  onCustomDateChange={(field, value) =>
                    setCustomDateRange((current) => ({
                      ...current,
                      [field]: value,
                    }))
                  }
                  onApplyCustomDate={() => {
                    setCurrentPage(1);
                    setIsDateMenuOpen(false);
                  }}
                  onReset={handleResetFilters}
                  onToggle={() => setIsDateMenuOpen((open) => !open)}
                  referenceDate={referenceDate}
                  selectedRange={selectedRange}
                />
                {hasActiveFilters ? (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full border border-[#e5d8cd] bg-white px-4 py-2.5 text-sm font-semibold text-[#cf5c2f] transition hover:bg-[#fff4ec]"
                  >
                    {t("vendorPanel.dateFilters.clear", { defaultValue: "Nullstill" })}
                  </button>
                ) : null}
              </div>
            </div>
          </div>

          <OrdersTable
            orders={visibleOrders}
            onOpenDetails={handleOpenDetails}
            onViewChangeRequest={handleViewChangeRequest}
          />

          <OrdersPagination
            currentPage={safeCurrentPage}
            endIndex={endIndex}
            onPageChange={setCurrentPage}
            startIndex={startIndex}
            totalItems={filteredOrders.length}
            totalPages={totalPages}
          />
        </div>
      </section></>}

      <OrderDetailsModal
        page
        autoOpenReview={autoOpenReview}
        order={selectedOrderDetail || selectedOrder}
        isLoading={selectedOrderDetailStatus === "loading"}
        isResolvingVendorAdjustment={isResolvingVendorAdjustment}
        error={selectedOrderDetailError}
        isOpen={Boolean(selectedOrder) && !isChangeRequestOpen && !isModifyPage}
        onApproveVendorAdjustment={handleApproveVendorChanges}
        onClose={handleCloseDetails}
        onModify={() => {
          setModifyError("");
          navigate(`/client-dashboard/orders/${encodeURIComponent(selectedOrderDetail?.rawId || selectedOrder?.rawId || routeOrderId)}/modify`);
        }}
        onRejectVendorAdjustment={handleRejectVendorChanges}
      />

      <OrderChangeRequestModal
        order={selectedOrderDetail || selectedOrder}
        isOpen={isChangeRequestOpen}
        isLoading={selectedOrderDetailStatus === "loading"}
        isResolving={isResolvingVendorAdjustment}
        error={selectedOrderDetailError}
        onApprove={handleApproveVendorChanges}
        onReject={handleRejectVendorChanges}
        onClose={handleCloseDetails}
      />

      {isModifyPage && selectedOrderDetail && selectedOrderDetailStatus === "succeeded" ? (
        <ModifyOrderModal
          page
          error={modifyError}
          initialValue={mapOrderToModifyForm(selectedOrderDetail || selectedOrder)}
          isLoading={selectedOrderDetailStatus === "loading"}
          isSaving={isModifySaving}
          onCancel={() => navigate(`/client-dashboard/orders/${encodeURIComponent(routeOrderId)}`)}
          onSave={handleModifySave}
        />
      ) : null}
      {isModifyPage && selectedOrderDetailStatus === "failed" && <OrdersErrorState message={selectedOrderDetailError} onRetry={() => dispatch(fetchClientOrderDetail(routeOrderId))} />}
      {isModifyPage && selectedOrderDetailStatus !== "failed" && selectedOrderDetailStatus !== "succeeded" && <OrdersLoadingState rows={3} columns={2} />}
    </div>
  );
}
