import CheckoutField from "./CheckoutField";
import { CHECKOUT_PLACEHOLDERS } from "../../constants/checkoutForm";
import { useTranslation } from "react-i18next";

export default function CheckoutAddressFields({
  mode,
  prefix,
  formState,
  updateField,
}) {
  const { t, i18n } = useTranslation();
  const countryLabel = /^(no|nb|nn)/i.test(i18n.language) ? "Land" : "Country";
  const lineTwoLabel =
    mode === "corporate" ? t("checkout.suiteFloorOptional") : t("checkout.apartmentFloorOptional");
  const firstRowLabel = mode === "corporate" ? t("checkout.city") : t("checkout.postalCode");
  const secondRowLabel = mode === "corporate" ? t("checkout.postalCode") : t("checkout.city");
  const firstRowKey = mode === "corporate" ? `${prefix}City` : `${prefix}PostalCode`;
  const secondRowKey =
    mode === "corporate" ? `${prefix}PostalCode` : `${prefix}City`;

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <CheckoutField label={countryLabel} value="Norway / Norge" readOnly autoComplete="country-name" className="sm:col-span-2" helperText={/^(no|nb|nn)/i.test(i18n.language) ? "Vi leverer kun i Norge." : "We deliver only within Norway."}/>
      <CheckoutField
        label={t("checkout.address")}
        value={formState[`${prefix}Address`]}
        name={`${prefix}Address`}
        onChange={(event) => updateField(`${prefix}Address`, event.target.value)}
        placeholder={CHECKOUT_PLACEHOLDERS.address}
        className="sm:col-span-2"
      />
      <CheckoutField
        label={lineTwoLabel}
        value={formState[`${prefix}AddressLine2`]}
        onChange={(event) =>
          updateField(`${prefix}AddressLine2`, event.target.value)
        }
        placeholder={
          mode === "corporate"
            ? CHECKOUT_PLACEHOLDERS.addressLine2
            : CHECKOUT_PLACEHOLDERS.apartment
        }
      />
      <CheckoutField
        label={firstRowLabel}
        value={formState[firstRowKey]}
        name={firstRowKey}
        type="text" inputMode={firstRowKey.endsWith("PostalCode") ? "numeric" : undefined} maxLength={firstRowKey.endsWith("PostalCode") ? 4 : undefined} pattern={firstRowKey.endsWith("PostalCode") ? "[0-9]{4}" : undefined}
        onChange={(event) => updateField(firstRowKey, event.target.value)}
        placeholder={
          mode === "corporate"
            ? CHECKOUT_PLACEHOLDERS.city
            : CHECKOUT_PLACEHOLDERS.postalCode
        }
      />
      <CheckoutField
        label={secondRowLabel}
        value={formState[secondRowKey]}
        name={secondRowKey}
        type="text" inputMode={secondRowKey.endsWith("PostalCode") ? "numeric" : undefined} maxLength={secondRowKey.endsWith("PostalCode") ? 4 : undefined} pattern={secondRowKey.endsWith("PostalCode") ? "[0-9]{4}" : undefined}
        onChange={(event) => updateField(secondRowKey, event.target.value)}
        placeholder={
          mode === "corporate"
            ? CHECKOUT_PLACEHOLDERS.postalCode
            : CHECKOUT_PLACEHOLDERS.city
        }
      />
    </div>
  );
}
