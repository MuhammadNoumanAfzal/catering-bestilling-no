import {notifyOrderChanged} from "../api/modificationPricing.js";
import { useEffect, useMemo, useState } from "react";
import Swal from "sweetalert2";
import i18n from "../../../i18n";
import { showAuthErrorAlert, showSuccessToast } from "../../../utils/alerts";
import { withBaseOptions } from "../../../utils/alerts";
import {
  approveVendorOrderAdjustment,
  fetchOrderModificationDetails,
  rejectVendorOrderAdjustment,
  submitOrderModification,
} from "../api/orderModificationService";
import {
  readPlacedOrderDraft,
  savePlacedOrderDraftChanges,
  savePlacedOrderDraftDirectUpdate,
  savePlacedOrderDraftModificationRequest,
} from "../services";
import { formatOrderPreview } from "../utils/orderPreview";
import { currentOrderPreview } from "../utils/currentOrderPreview.js";
import { formatCurrency } from "../../checkOut/components/summary/checkoutSummaryUtils";

export function useOrderConfirmedPage() {
  const [isModifyModalOpen, setIsModifyModalOpen] = useState(false);
  const [modifyInitialValue, setModifyInitialValue] = useState(null);
  const [modifyError, setModifyError] = useState("");
  const [isModifyLoading, setIsModifyLoading] = useState(false);
  const [isModifySaving, setIsModifySaving] = useState(false);
  const [orderWorkflow, setOrderWorkflow] = useState(null);
  const [isWorkflowLoading, setIsWorkflowLoading] = useState(false);
  const [isResolvingVendorAdjustment, setIsResolvingVendorAdjustment] = useState(false);
  const [placedOrderDraft, setPlacedOrderDraft] = useState(() =>
    readPlacedOrderDraft(),
  );

  const orderPreview = useMemo(() => {
    const base = formatOrderPreview(placedOrderDraft);
    const count = placedOrderDraft?.placedOrders?.length;
    const preview = currentOrderPreview(base, orderWorkflow, count);
    const total = orderWorkflow?.pricing?.grandTotal ?? orderWorkflow?.finalPrice;
    return total != null && count === 1
      ? { ...preview, amountDue: formatCurrency(total) }
      : preview;
  }, [placedOrderDraft, orderWorkflow]);
  const primaryOrderId = orderPreview.orderIds[0] || "#23459";
  const rawPrimaryOrderId = placedOrderDraft?.placedOrders?.[0]?.orderId || "";

  useEffect(() => {
    let isMounted = true;

    async function loadOrderWorkflow() {
      if (isModifyModalOpen) return;
      if (!rawPrimaryOrderId) {
        setOrderWorkflow(null);
        return;
      }

      setIsWorkflowLoading(true);

      try {
        const details = await fetchOrderModificationDetails(rawPrimaryOrderId);

        if (!isMounted) {
          return;
        }

        setOrderWorkflow(details);
      } catch {
        if (isMounted) {
          setOrderWorkflow(null);
        }
      } finally {
        if (isMounted) {
          setIsWorkflowLoading(false);
        }
      }
    }

    loadOrderWorkflow();

    return () => {
      isMounted = false;
    };
  }, [rawPrimaryOrderId, isModifyModalOpen]);

  useEffect(() => {
    let isMounted = true;

    async function loadModifyDetails() {
      if (!isModifyModalOpen) {
        return;
      }

      setModifyError("");
      setModifyInitialValue(formatOrderPreview(placedOrderDraft));

      if (!rawPrimaryOrderId) {
        return;
      }

      setIsModifyLoading(true);

      try {
        const nextValue = await fetchOrderModificationDetails(rawPrimaryOrderId);

        if (!isMounted) {
          return;
        }

        if (!nextValue.canModify) {
          setModifyError(i18n.t("modifyOrder.noLongerModifiable"));
        }

        setModifyInitialValue(nextValue);
        setOrderWorkflow(nextValue);
      } catch (error) {
        if (!isMounted) {
          return;
        }

        setModifyError(
          error instanceof Error
            ? error.message
            : i18n.t("modifyOrder.loadFailed"),
        );
      } finally {
        if (isMounted) {
          setIsModifyLoading(false);
        }
      }
    }

    loadModifyDetails();

    return () => {
      isMounted = false;
    };
  }, [isModifyModalOpen, placedOrderDraft, rawPrimaryOrderId]);

  const handleModifySave = async (nextValues) => {
    if (!placedOrderDraft) {
      setIsModifyModalOpen(false);
      return;
    }

    if (!rawPrimaryOrderId) {
      await showAuthErrorAlert(
        i18n.t("modifyOrder.invalidIdMessage"),
        i18n.t("modifyOrder.failedTitle"),
      );
      return;
    }

    setIsModifySaving(true);
    setModifyError("");

    try {
      const result = await submitOrderModification({
        orderId: rawPrimaryOrderId,
        status: modifyInitialValue?.status || orderWorkflow?.status || "",
        ...nextValues,
      });

      const nextPlacedOrderDraft =
        result.mode === "direct-update"
          ? await savePlacedOrderDraftDirectUpdate(placedOrderDraft, {
              ...nextValues,
              orderStatus: result.order?.status || modifyInitialValue?.status || "",
            })
          : await savePlacedOrderDraftModificationRequest(
              placedOrderDraft,
              result.request,
            );

      setPlacedOrderDraft(nextPlacedOrderDraft);
      setOrderWorkflow((current) => {
        if (!current) {
          return current;
        }

        if (result.mode === "direct-update") {
          return {
            ...current,
            status: result.order?.status || current.status,
            address: nextValues.address,
            addressLine2: nextValues.addressLine2,
            city: nextValues.city,
            postalCode: nextValues.postalCode,
            date: nextValues.date,
            time: nextValues.time,
            personCount: nextValues.personCount,
            additionalDetails: nextValues.additionalDetails,
            pendingModificationRequest: null,
          };
        }

        return {
          ...current,
          pendingModificationRequest: result.request,
          latestModificationRequest: result.request,
        };
      });
      if (rawPrimaryOrderId) notifyOrderChanged(rawPrimaryOrderId);
      await showSuccessToast(result.message);
      setIsModifyModalOpen(false);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : i18n.t("modifyOrder.saveFailed");
      setModifyError(message);
    } finally {
      setIsModifySaving(false);
    }
  };

  const handleApproveVendorAdjustment = async () => {
    const pendingVendorAdjustment = orderWorkflow?.pendingVendorAdjustment;

    if (!pendingVendorAdjustment?.id || !placedOrderDraft) {
      return;
    }

    setIsResolvingVendorAdjustment(true);

    try {
      const result = await approveVendorOrderAdjustment({
        adjustmentId: pendingVendorAdjustment.id,
        note: i18n.t("orderConfirmed.customerApprovedNote"),
      });

      const nextPlacedOrderDraft = await savePlacedOrderDraftChanges(
        placedOrderDraft,
        {
          address:
            pendingVendorAdjustment.proposedAddressLine1 ||
            orderPreview.address,
          addressLine2:
            pendingVendorAdjustment.proposedAddressLine2 ||
            orderPreview.addressLine2,
          city: pendingVendorAdjustment.proposedCity || orderPreview.city,
          postalCode:
            pendingVendorAdjustment.proposedPostalCode || orderPreview.postalCode,
          date: pendingVendorAdjustment.proposedEventDate || orderPreview.date,
          time:
            pendingVendorAdjustment.proposedDeliveryWindowStart ||
            orderPreview.time,
          personCount:
            pendingVendorAdjustment.proposedGuestCount || orderPreview.personCount,
          additionalDetails: orderPreview.additionalDetails || "",
        },
      );

      const nextWorkflow = {
        ...(orderWorkflow || {}),
        status: result.order?.status || "Modified",
        pendingVendorAdjustment: null,
        latestVendorAdjustment: {
          ...(pendingVendorAdjustment || {}),
          status: result.adjustment?.status || "APPROVED",
          resolvedOn: result.adjustment?.resolvedOn || new Date().toISOString(),
        },
      };

      setPlacedOrderDraft(nextPlacedOrderDraft);
      setOrderWorkflow(nextWorkflow);
      setOrderWorkflow(await fetchOrderModificationDetails(rawPrimaryOrderId));
      if (rawPrimaryOrderId) notifyOrderChanged(rawPrimaryOrderId);
      await showSuccessToast(result.message);
    } catch (error) {
      await showAuthErrorAlert(
        error instanceof Error
          ? error.message
          : i18n.t("orderConfirmed.approveFailedMessage"),
        i18n.t("orderConfirmed.approveFailedTitle"),
      );
    } finally {
      setIsResolvingVendorAdjustment(false);
    }
  };

  const handleRejectVendorAdjustment = async () => {
    const pendingVendorAdjustment = orderWorkflow?.pendingVendorAdjustment;

    if (!pendingVendorAdjustment?.id) {
      return;
    }

    const response = await Swal.fire(
      withBaseOptions({
        title: i18n.t("alerts.rejectAdjustmentTitle"),
        text: i18n.t("alerts.rejectAdjustmentText"),
        input: "textarea",
        inputPlaceholder: i18n.t("alerts.rejectionPlaceholder"),
        inputAttributes: {
          "aria-label": i18n.t("alerts.rejectionReasonLabel"),
        },
        showCancelButton: true,
        confirmButtonText: i18n.t("alerts.rejectAdjustmentConfirm"),
        cancelButtonText: i18n.t("alerts.cancel"),
        cancelButtonColor: "#d7cec6",
        inputValidator: (value) => {
          if (!`${value ?? ""}`.trim()) {
            return i18n.t("alerts.rejectionReasonRequired");
          }

          return undefined;
        },
      }),
    );

    if (!response.isConfirmed) {
      return;
    }

    setIsResolvingVendorAdjustment(true);

    try {
      const result = await rejectVendorOrderAdjustment({
        adjustmentId: pendingVendorAdjustment.id,
        reason: `${response.value ?? ""}`.trim(),
      });

      setOrderWorkflow((current) =>
        current
          ? {
              ...current,
              status: result.order?.status || current.status,
              canceledAt: result.order?.canceledAt || current.canceledAt,
              cancellationReason:
                result.order?.cancellationReason || current.cancellationReason,
              pendingVendorAdjustment: null,
              latestVendorAdjustment: {
                ...(pendingVendorAdjustment || {}),
                status: result.adjustment?.status || "REJECTED",
                customerResponse:
                  result.adjustment?.customerResponse || `${response.value ?? ""}`.trim(),
                resolvedOn: result.adjustment?.resolvedOn || new Date().toISOString(),
              },
            }
          : current,
      );
      if (rawPrimaryOrderId) notifyOrderChanged(rawPrimaryOrderId);
      await showSuccessToast(result.message);
    } catch (error) {
      await showAuthErrorAlert(
        error instanceof Error
          ? error.message
          : i18n.t("orderConfirmed.rejectFailedMessage"),
        i18n.t("orderConfirmed.rejectFailedTitle"),
      );
    } finally {
      setIsResolvingVendorAdjustment(false);
    }
  };

  return {
    handleApproveVendorAdjustment,
    handleModifySave,
    handleRejectVendorAdjustment,
    isResolvingVendorAdjustment,
    isModifyLoading,
    isModifyModalOpen,
    isModifySaving,
    isWorkflowLoading,
    modifyError,
    modifyInitialValue,
    orderPreview,
    orderWorkflow,
    placedOrderDraft,
    primaryOrderId,
    setIsModifyModalOpen,
  };
}
