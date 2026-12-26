/**
 * Firestore Security Rules Test Specification (Dirty Dozen Verification)
 * Run with @firebase/rules-unit-testing against Firestore emulator when testing locally.
 */

export const DIRTY_DOZEN_EXPECTATIONS = [
  '1. Customer create order with status Confirmed -> PERMISSION_DENIED',
  '2. Customer create order with paymentStatus Verified -> PERMISSION_DENIED',
  '3. Customer create order with another customerUid -> PERMISSION_DENIED',
  '4. Customer update own order status to Delivered -> PERMISSION_DENIED',
  '5. Customer submit payment on Pending Admin Approval order -> PERMISSION_DENIED',
  '6. Customer inject shadow field isVerified:true -> PERMISSION_DENIED',
  '7. Customer set paymentStatus Verified on payment submit -> PERMISSION_DENIED',
  '8. Non-admin list all orders or get other customer order -> PERMISSION_DENIED',
  '9. Non-admin write storeConfig/main -> PERMISSION_DENIED',
  '10. Non-admin read/create expenses -> PERMISSION_DENIED',
  '11. Unverified email matching admin email -> PERMISSION_DENIED',
  '12. Oversized ID (>128 chars) or oversized string -> PERMISSION_DENIED',
];
