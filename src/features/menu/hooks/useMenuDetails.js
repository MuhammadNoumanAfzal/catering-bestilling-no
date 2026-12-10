import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  selectAssociatedVendor,
  selectCurrentProduct,
  selectMenuError,
  selectMenuStatus,
} from "../selectors/menuSelectors";
import { fetchProductDetails } from "../store/menuSlice";

export function useMenuDetails({ itemId, vendorSlug }) {
  const dispatch = useDispatch();
  const storedItem = useSelector(selectCurrentProduct);
  const storedVendor = useSelector(selectAssociatedVendor);
  const storedKey = useSelector(state => state.menu.currentKey);
  const matches = storedKey === JSON.stringify([itemId, vendorSlug]);
  const menuItem = matches ? storedItem : null;
  const vendor = matches ? storedVendor : null;
  const status = useSelector(selectMenuStatus);
  const error = useSelector(selectMenuError);
  const isLoading =
    Boolean(itemId && vendorSlug) &&
    (status === 'idle' || status === 'loading' || (!menuItem && status !== 'failed'));

  useEffect(() => {
    if (!itemId || !vendorSlug) {
      return;
    }

    dispatch(fetchProductDetails({ itemId, vendorSlug }));
  }, [dispatch, itemId, vendorSlug]);

  return {
    menuItem,
    vendor,
    status,
    error,
    isLoading,
  };
}
