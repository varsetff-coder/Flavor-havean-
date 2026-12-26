# Security Specification — Flavor Heaven Order & Payment System

## Data Invariants
1. Every customer order (`orders/{orderId}`) must carry `customerUid == request.auth.uid`, start with `status == 'Pending Admin Approval'` and `paymentStatus == 'Unpaid'`.
2. Customers can only read or list their own orders (`resource.data.customerUid == request.auth.uid`).
3. Customers cannot accept their own orders, mark payments as `'Verified'`, or transition orders into `'Confirmed'`, `'Preparing'`, `'Ready for Delivery'`, `'Out for Delivery'`, or `'Delivered'`.
4. Customers may only submit delivery-charge payment details (`bKash`/`Nagad` sender number, transaction ID, amount) when the order status is `'Accepted - Payment Required'` or `'Payment Rejected'`, and the resulting status must be strictly `'Payment Verification Pending'` and `paymentStatus == 'Verification Pending'`.
5. Only a verified Admin (`request.auth.token.email == 'amd968674@gmail.com' && request.auth.token.email_verified == true`, or UID in `/admins/{uid}`) may Accept/Reject orders, Verify/Reject payments, update delivery stages, modify store settings (`bKash`/`Nagad` numbers, delivery charge), edit banners/categories/dishes, or access `/expenses`.
6. Notifications (`notifications/{notifId}`) are readable strictly by `recipientUid == request.auth.uid` or Admin.
7. All document IDs are checked against `^[a-zA-Z0-9_\-]+$` (<= 128 chars) and all strings enforce explicit `.size()` limits.
8. Client-provided timestamps on `createdAt`/`updatedAt` must equal `request.time`.

## Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. Customer creates order with `status: "Confirmed"` directly.
2. Customer creates order with `paymentStatus: "Verified"`.
3. Customer creates order with spoofed `customerUid: "another-user-uid"`.
4. Customer updates own order to `status: "Accepted - Payment Required"` or `"Delivered"`.
5. Customer submits payment details on a `"Pending Admin Approval"` or `"Rejected by Admin"` order.
6. Customer injects shadow field `{ isVerified: true }` on order update.
7. Customer sets `paymentStatus: "Verified"` while submitting payment details.
8. Non-admin customer reads another customer's order or runs unfiltered `list` on `/orders`.
9. Non-admin user writes to `/storeConfig/main` to change `bkashNumber` or `deliveryCharge`.
10. Non-admin user reads or creates records in `/expenses`.
11. Unverified email matching admin string tries to access admin endpoints (`email_verified: false`).
12. Attacker injects oversized (> 128 char) ID or oversized string field into `/banners`, `/orders`, or `/notifications`.
