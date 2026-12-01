'use client';

import Link from 'next/link';
import { useState } from 'react';

import { phoneLooksValid } from '@/components/cart/checkout-form';
import { WhatsAppIcon } from '@/components/home/icons';
import { PageHead } from '@/components/store/page-head';
import { formatTaka } from '@/lib/money';

import { PARCEL_STATUS_TEXT } from './order-details';
import { OrderTimeline, STATUS_PILL } from './order-timeline';
import { useOrderLookup } from './use-order-lookup';

const ORDER_NUMBER = /^[A-Za-z]{2,4}-?[0-9A-Za-z]{6,12}$/;

/**
 * Guest order tracking (design J-Track): order number and the phone number used at checkout,
 * or the secret link from the confirmation email. Status comes from the order and courier records.
 */
export function TrackOrder() {
  const { state, error, lookup, whatsappFor } = useOrderLookup();
  const [orderNumber, setOrderNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [checked, setChecked] = useState(false);

  const onoBad = checked && !ORDER_NUMBER.test(orderNumber.trim());
  const phoneBad = checked && !phoneLooksValid(phone);
  const loading = state.status === 'loading' || state.status === 'checking';
  const order = state.status === 'found' ? state.order : null;
  const pill = order ? STATUS_PILL[order.status] : null;
  const help = whatsappFor(
    order
      ? `Hi, I have a question about my order ${order.orderNumber}.`
      : 'Hi, I need help with an order.',
  );

  return (
    <div className="cartg" style={{ paddingTop: 8 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        <PageHead
          title="Where’s my jersey?"
          sub="No account needed. Use the order number from your confirmation and the phone number you ordered with."
        />
        <form
          className="card co-sec"
          noValidate
          aria-label="Find your order"
          onSubmit={(e) => {
            e.preventDefault();
            setChecked(true);
            if (!ORDER_NUMBER.test(orderNumber.trim()) || !phoneLooksValid(phone)) return;
            void lookup({ orderNumber: orderNumber.trim().toUpperCase(), phone });
          }}
        >
          <div className="grid2">
            <label className="fld2">
              Order number
              <input
                type="text"
                value={orderNumber}
                placeholder="e.g. ZC-7Q4K9M2A"
                autoCapitalize="characters"
                autoComplete="off"
                maxLength={20}
                aria-invalid={onoBad || undefined}
                onChange={(e) => {
                  setOrderNumber(e.target.value);
                }}
              />
              {onoBad ? (
                <span className="em">Enter the order number from your confirmation.</span>
              ) : null}
            </label>
            <label className="fld2">
              Mobile number
              <input
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="01XXXXXXXXX"
                maxLength={20}
                value={phone}
                aria-invalid={phoneBad || undefined}
                onChange={(e) => {
                  setPhone(e.target.value);
                }}
              />
              {phoneBad ? (
                <span className="em">Enter the 11-digit mobile number you ordered with.</span>
              ) : null}
            </label>
          </div>
          {error ? (
            <span className="err" role="alert">
              {error}
            </span>
          ) : null}
          <button type="submit" className="btn" style={{ width: 'max-content' }} disabled={loading}>
            {state.status === 'loading' ? <span className="spin" aria-hidden="true" /> : null}
            {state.status === 'loading' ? 'Finding your order…' : 'Track order'}
          </button>
          <p className="small" style={{ margin: 0 }}>
            Logged in? Your <Link href="/account">order history</Link> shows every order with live
            status.
          </p>
        </form>

        {order && pill ? (
          <section
            className="card co-sec"
            aria-labelledby="res-h"
            style={{ animation: 'tw-up .4s both' }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 12,
                flexWrap: 'wrap',
              }}
            >
              <h2 className="disp" id="res-h" style={{ margin: 0, fontSize: 34 }}>
                {order.orderNumber}
              </h2>
              <span className="st" style={{ '--sc': pill.colour } as React.CSSProperties}>
                <i />
                {pill.text}
              </span>
            </div>
            <OrderTimeline order={order} />
            {order.shipment?.trackingStatus ? (
              <p className="small" style={{ margin: 0 }}>
                Courier update:{' '}
                {PARCEL_STATUS_TEXT[order.shipment.trackingStatus] ?? order.shipment.trackingStatus}
              </p>
            ) : null}
          </section>
        ) : null}
      </div>

      <aside style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {order ? (
          <div className="card sum" style={{ position: 'static' }}>
            <h2 className="disp">Shipment</h2>
            <div className="srow">
              <span>Courier</span>
              <strong>{order.shipment?.carrier ?? 'Not booked yet'}</strong>
            </div>
            {order.shipment?.trackingCode ? (
              <div className="srow">
                <span>Consignment ID</span>
                <strong>{order.shipment.trackingCode}</strong>
              </div>
            ) : null}
            <div className="srow">
              <span>Delivering to</span>
              <strong>
                {order.address.upazila}, {order.address.district}
              </strong>
            </div>
            <div className="srow tot">
              <span>{order.paymentStatus === 'PAID' ? 'Paid' : 'Pay on delivery'}</span>
              <strong>{formatTaka(order.total)}</strong>
            </div>
          </div>
        ) : null}
        <div
          className="card"
          style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 10 }}
        >
          <strong className="disp" style={{ fontSize: 26 }}>
            Need help with an order?
          </strong>
          <span style={{ color: '#5A5C63', lineHeight: 1.5 }}>
            Message us with your order number and we’ll check with the courier.
          </span>
          {help ? (
            <a
              href={help}
              className="wa-btn"
              style={{ height: 48 }}
              target="_blank"
              rel="noopener noreferrer"
            >
              <WhatsAppIcon size={18} />
              Chat on WhatsApp
            </a>
          ) : null}
        </div>
        <div
          className="card"
          style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 6 }}
        >
          <span className="lab">What the statuses mean</span>
          <span className="small">
            <strong>Pending</strong>: order received. <strong>Confirmed</strong>: we spoke to you by
            phone. <strong>Processing</strong>: being packed. <strong>Shipped</strong>: with the
            courier. <strong>On hold</strong>: we couldn’t reach you; we’ll try again.
          </span>
        </div>
      </aside>
    </div>
  );
}
