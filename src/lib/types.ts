export type Mockup = "bag" | "pouch" | "label" | "box" | "roll" | "cup" | "tag" | "bottle" | "sack";

export type SizeOpt = { label: string; unit_price?: number | null };
export type MaterialOpt = { label: string; add?: number | null };

export type Product = {
  id: string;
  slug: string;
  name: string;
  category: string;
  tagline: string | null;
  description: string | null;
  image_url: string | null;
  gallery: string[];
  mockup: Mockup;
  unit_price: number;
  unit_label: string;
  min_qty: number;
  /** Sold in multiples of this many. */
  qty_step: number;
  /** False: customers see "Get a Custom Quote" instead of the price. */
  show_price?: boolean;
  sizes: SizeOpt[];
  materials: MaterialOpt[];
  lead_time: string | null;
  canvas_w: number;
  canvas_h: number;
  active: boolean;
  featured: boolean;
  sort_order: number;
  created_at?: string;
};

export type Settings = {
  business_name: string;
  tagline: string | null;
  phone: string | null;
  whatsapp: string | null;
  support_email: string | null;
  tiktok: string | null;
  address: string | null;
  notify_emails: string[];
  currency: string;
  print_payment_mode: "deposit" | "full" | "quote";
  deposit_percent: number;
  design_download_price: number;
  design_service_fee: number;
  mpesa_stk_enabled: boolean;
  mpesa_type: "paybill" | "till";
  mpesa_shortcode: string | null;
  mpesa_till_number: string | null;
  mpesa_account_ref: string | null;
  manual_payment_enabled: boolean;
  manual_payment_instructions: string | null;
  site_url: string | null;
  /** false: the site shows "Get a Custom Quote" instead of prices */
  show_prices?: boolean;
  /** The shop shows products in the order of the staff categories. */
  shop_by_category?: boolean;
  google_review_url?: string | null;
  business_type?: string | null;
  /** The email printed on documents and shown on the site. Replies to automatic emails go to support_email. */
  public_email?: string | null;
  website?: string | null;
  logo_url?: string | null;
  vat_rate?: number;
  tot_rate?: number;
  /** Printed on invoices when filled in. */
  kra_pin?: string | null; vat_number?: string | null;
  bank_name?: string | null; bank_account_name?: string | null; bank_account_no?: string | null; bank_branch?: string | null; bank_swift?: string | null;
  /** Month the financial year starts, 1 to 12. */
  fy_start?: number;
  default_location?: string | null;
  auto_numbers?: boolean;
  auto_deduct?: boolean;
  low_stock_alerts?: boolean;
  notifications_on?: boolean;
  /** Extra words at the bottom of quotations, invoices and delivery notes. */
  doc_notes?: Partial<Record<"quotation" | "invoice" | "delivery", string>>;
  last_backup_at?: string | null;
  wa_enabled?: boolean;
  /** What a customer reads right after asking for a quotation. */
  wa_quote_message?: string | null;
  wa_phone_number_id?: string | null;
  adobe_express_client_id?: string | null;
  imgly_license_key?: string | null;
  polotno_api_key?: string | null;
  canva_client_id?: string | null;
};

export type SecureSettings = {
  mpesa_env: "sandbox" | "production";
  mpesa_consumer_key: string | null;
  mpesa_consumer_secret: string | null;
  mpesa_passkey: string | null;
  resend_api_key: string | null;
  email_from: string;
  email_provider?: "gmail" | "resend";
  smtp_host?: string | null;
  smtp_port?: number | null;
  smtp_user?: string | null;
  smtp_pass?: string | null;
  admin_setup_code: string;
  canva_client_secret?: string | null;
};

export type Profile = {
  id: string;
  email: string | null;
  full_name: string;
  phone: string | null;
  business_name: string | null;
  location: string | null;
  created_at: string;
};

export type Design = {
  id: string;
  user_id: string;
  product_id: string | null;
  name: string;
  canvas: any;
  preview_url: string | null;
  width: number | null;
  height: number | null;
  created_at: string;
  updated_at: string;
};

export type OrderKind = "print" | "download" | "design_service";
export type OrderStatus =
  | "received" | "artwork_review" | "designing" | "approved" | "plate_making" | "printing"
  | "converting" | "packing" | "ready" | "dispatched" | "delivered" | "completed" | "cancelled";
export type PaymentStatus = "unpaid" | "pending" | "partial" | "paid" | "failed" | "not_required";

export type OrderItem = { product_id: string | null; name: string; size: string | null; material: string | null; quantity: number; unit_price: number; total: number; /** VAT percent on this line. Older orders have one rate for the whole order. */ vat?: number };

export type Order = {
  id: string;
  order_no: string;
  /** Each document's own number, given by the database when that document first exists. */
  qt_no?: string | null; po_no?: string | null; dn_no?: string | null; inv_no?: string | null;
  user_id: string | null;
  kind: OrderKind;
  design_id: string | null;
  product_id: string | null;
  product_name: string | null;
  size: string | null;
  material: string | null;
  quantity: number;
  unit_price: number;
  subtotal: number;
  design_fee: number;
  total: number;
  amount_due_now: number;
  amount_paid: number;
  status: OrderStatus;
  payment_status: PaymentStatus;
  payment_method: string | null;
  mpesa_receipt: string | null;
  mpesa_checkout_id: string | null;
  payment_phone: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  customer_email: string | null;
  business_name: string | null;
  delivery_method: string | null;
  delivery_location: string | null;
  brief: string | null;
  notes: string | null;
  admin_notes: string | null;
  preview_url: string | null;
  print_file_url: string | null;
  due_date?: string | null;
  client_id?: string | null;
  items?: OrderItem[] | null;
  vat?: number;
  quote_status?: "draft" | "sent" | "accepted" | "declined" | "converted" | null;
  quote_sent_at?: string | null;
  valid_until?: string | null;
  factory?: string | null;
  machine?: string | null;
  start_date?: string | null;
  delivery_date?: string | null;
  driver_id?: string | null;
  vehicle_id?: string | null;
  /** The invoice for this order, once staff have worked on it. Null: made on its own when the order was agreed. */
  inv_state?: "draft" | "proforma" | "issued" | null;
  inv_date?: string | null; inv_due?: string | null; inv_ref?: string | null; inv_terms?: string | null; inv_notes?: string | null;
  /** own: started as an invoice, not from an order. bank: print bank details. share: the customer link works. */
  inv_opts?: { own?: boolean; bank?: boolean; share?: boolean } | null;
  share_token?: string | null;
  /** What a quotation from the quotation maker says: its date, reference, terms and notes. */
  qt_opts?: { date?: string; ref?: string | null; terms?: string | null; notes?: string | null; bank?: boolean; share?: boolean } | null;
  /** Sent with the website's quote form: each product with its label and answer pairs. */
  request?: { phone?: string; items: { name: string; rows: [string, string][] }[]; vat: "inclusive" | "exclusive" } | null;
  /** Set only while it is being drawn as a quotation. Never saved. */
  doc?: "quote" | null;
  created_at: string;
  updated_at: string;
};

export type OrderEvent = { id: number; order_id: string; status: string | null; title: string; note: string | null; created_at: string };
