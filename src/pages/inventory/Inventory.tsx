import { useMemo, useState } from 'react';
import {
  Package,
  Boxes,
  Wrench,
  ShoppingCart,
  PackagePlus,
  PackageCheck,
  AlertTriangle,
  CalendarClock,
  CircleDollarSign,
  Plus,
  Minus,
  Search,
  Send,
  Truck,
  Eye,
  TrendingUp,
  ClipboardList,
} from 'lucide-react';
import type {
  CurrencySettings,
  Equipment,
  InventoryItem,
  PurchaseOrder,
  Supplier,
} from '@/types';
import { useData } from '@/data/store';
import { useAuth } from '@/auth/AuthContext';
import { lowStockItems, expiringItems } from '@/data/selectors';
import { Badge, StatTile, EmptyState, SectionCard, Progress } from '@/components/ui/primitives';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { formatMoney, formatMoneyCompact } from '@/utils/format';
import { todayISO, formatDateMed, diffDays, addDays } from '@/utils/dates';
import { uid } from '@/utils/id';
import './inventory.css';

type Tab = 'supplies' | 'equipment' | 'purchasing';

const PO_STATUS: Record<PurchaseOrder['status'], { label: string; variant: 'neutral' | 'info' | 'success' }> = {
  draft: { label: 'Draft', variant: 'neutral' },
  submitted: { label: 'Submitted', variant: 'info' },
  received: { label: 'Received', variant: 'success' },
};

const EQUIP_STATUS: Record<Equipment['status'], { label: string; variant: 'success' | 'warning' | 'danger' }> = {
  operational: { label: 'Operational', variant: 'success' },
  'service-due': { label: 'Service due', variant: 'warning' },
  'out-of-service': { label: 'Out of service', variant: 'danger' },
};

export function Inventory() {
  const { db, update } = useData();
  const { currentUser, permissions } = useAuth();
  const { toast } = useToast();
  const cur = db.settings.currency;
  const canManage = permissions.manageInventory;

  const [tab, setTab] = useState<Tab>('supplies');

  const supplierById = useMemo(
    () => new Map(db.suppliers.map((s) => [s.id, s])),
    [db.suppliers],
  );
  const supplierName = (id: string) => supplierById.get(id)?.name ?? 'Unknown supplier';

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="page-title">Inventory &amp; Supply Management</h1>
          <div className="page-sub">
            Track supplies, equipment, and purchasing for {db.settings.practiceName}.
          </div>
        </div>
        {!canManage && (
          <span className="inv-readonly" title="Your role has view-only access to inventory.">
            <Eye /> View only
          </span>
        )}
      </div>

      <div className="tabs" style={{ marginBottom: 18 }}>
        <button
          className={`tab ${tab === 'supplies' ? 'active' : ''}`}
          onClick={() => setTab('supplies')}
        >
          <Boxes /> Supplies
        </button>
        <button
          className={`tab ${tab === 'equipment' ? 'active' : ''}`}
          onClick={() => setTab('equipment')}
        >
          <Wrench /> Equipment
        </button>
        <button
          className={`tab ${tab === 'purchasing' ? 'active' : ''}`}
          onClick={() => setTab('purchasing')}
        >
          <ShoppingCart /> Purchasing
        </button>
      </div>

      {tab === 'supplies' && (
        <SuppliesTab
          db={db}
          update={update}
          canManage={canManage}
          supplierName={supplierName}
          suppliers={db.suppliers}
          currency={cur}
        />
      )}
      {tab === 'equipment' && (
        <EquipmentTab db={db} update={update} canManage={canManage} />
      )}
      {tab === 'purchasing' && (
        <PurchasingTab
          db={db}
          update={update}
          canManage={canManage}
          supplierName={supplierName}
          currentUserName={currentUser?.name ?? 'Unknown'}
          onToast={toast}
          currency={cur}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Shared small helpers
// ---------------------------------------------------------------------------

type Currency = CurrencySettings;

type DB = ReturnType<typeof useData>['db'];
type UpdateFn = ReturnType<typeof useData>['update'];

/** Expiration label + badge variant for an item (or null if not perishable). */
function expiryBadge(item: InventoryItem): { label: string; variant: 'danger' | 'warning' } | null {
  if (!item.expirationDate) return null;
  const days = diffDays(item.expirationDate, todayISO());
  if (days < 0) return { label: 'Expired', variant: 'danger' };
  if (days <= 60) return { label: `Expires in ${days}d`, variant: 'warning' };
  return null;
}

// ---------------------------------------------------------------------------
// Supplies tab
// ---------------------------------------------------------------------------

function SuppliesTab({
  db,
  update,
  canManage,
  supplierName,
  suppliers,
  currency,
}: {
  db: DB;
  update: UpdateFn;
  canManage: boolean;
  supplierName: (id: string) => string;
  suppliers: Supplier[];
  currency: Currency;
}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [adjusting, setAdjusting] = useState<InventoryItem | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  const categories = useMemo(
    () => Array.from(new Set(db.inventory.map((i) => i.category))).sort(),
    [db.inventory],
  );

  const lowCount = lowStockItems(db).length;
  const expiringCount = expiringItems(db, 60).length;
  const totalValue = db.inventory.reduce((s, i) => s + i.quantity * i.unitPrice, 0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return db.inventory
      .filter((i) => category === 'all' || i.category === category)
      .filter(
        (i) =>
          !q ||
          i.name.toLowerCase().includes(q) ||
          i.sku.toLowerCase().includes(q) ||
          supplierName(i.supplierId).toLowerCase().includes(q),
      )
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [db.inventory, query, category, supplierName]);

  function adjustQty(item: InventoryItem, delta: number) {
    update((draft) => {
      const target = draft.inventory.find((i) => i.id === item.id);
      if (target) target.quantity = Math.max(0, target.quantity + delta);
    });
  }

  return (
    <>
      <div className="grid grid-4" style={{ marginBottom: 18 }}>
        <StatTile
          label="Total Items"
          value={String(db.inventory.length)}
          icon={<Package />}
          color="var(--brand-600)"
          bg="var(--brand-50)"
        />
        <StatTile
          label="Low Stock"
          value={String(lowCount)}
          icon={<AlertTriangle />}
          color="var(--amber)"
          bg="#fffbeb"
          foot={lowCount > 0 ? <span className="trend-down">At or below par</span> : <span className="muted">All stocked</span>}
        />
        <StatTile
          label="Expiring Soon (60d)"
          value={String(expiringCount)}
          icon={<CalendarClock />}
          color="var(--rose)"
          bg="#fff1f2"
        />
        <StatTile
          label="Inventory Value"
          value={formatMoneyCompact(totalValue, currency)}
          icon={<CircleDollarSign />}
          color="var(--emerald)"
          bg="#ecfdf5"
        />
      </div>

      <SectionCard
        title="Supplies Catalog"
        icon={<Boxes size={17} color="var(--brand-600)" />}
        actions={
          canManage ? (
            <button className="btn btn-primary btn-sm" onClick={() => setShowAdd(true)}>
              <PackagePlus size={15} /> Add item
            </button>
          ) : undefined
        }
        bodyClass="card-body"
      >
        <div className="inv-toolbar">
          <div className="search">
            <Search />
            <input
              className="input"
              placeholder="Search by name, SKU, or supplier…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <select className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="all">All categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            icon={<Package />}
            title="No matching supplies"
            message="Try a different search term or category filter."
          />
        ) : (
          <div className="scroll-y">
            <table className="table table-hover">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Supplier</th>
                  <th>Category</th>
                  <th className="right">Qty</th>
                  <th className="right">Par</th>
                  <th className="right">Unit price</th>
                  <th>Location</th>
                  <th>Expiration</th>
                  {canManage && <th className="right">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => {
                  const low = item.quantity <= item.parLevel;
                  const exp = expiryBadge(item);
                  const stockPct = item.parLevel > 0 ? (item.quantity / (item.parLevel * 2)) * 100 : 100;
                  return (
                    <tr key={item.id}>
                      <td>
                        <div className="semibold">{item.name}</div>
                        <div className="tiny muted mono">{item.sku}</div>
                      </td>
                      <td className="small">{supplierName(item.supplierId)}</td>
                      <td>
                        <span className="chip">{item.category}</span>
                      </td>
                      <td className="right">
                        <div className="inv-stockbar">
                          <div className="row between gap-6">
                            <span className="semibold">{item.quantity}</span>
                            {low ? (
                              <Badge variant="warning">Low</Badge>
                            ) : (
                              <span className="tiny muted">in stock</span>
                            )}
                          </div>
                          <Progress
                            value={stockPct}
                            color={low ? 'var(--amber)' : 'var(--brand-500)'}
                          />
                        </div>
                      </td>
                      <td className="right muted">{item.parLevel}</td>
                      <td className="right">{formatMoney(item.unitPrice, currency)}</td>
                      <td className="small">{item.location}</td>
                      <td>
                        {item.expirationDate ? (
                          exp ? (
                            <Badge variant={exp.variant}>{exp.label}</Badge>
                          ) : (
                            <span className="small muted">{formatDateMed(item.expirationDate)}</span>
                          )
                        ) : (
                          <span className="tiny muted">—</span>
                        )}
                      </td>
                      {canManage && (
                        <td>
                          <div className="inv-row-actions">
                            <button
                              className="btn btn-secondary btn-icon btn-sm"
                              aria-label={`Decrease ${item.name}`}
                              disabled={item.quantity <= 0}
                              onClick={() => adjustQty(item, -1)}
                            >
                              <Minus size={14} />
                            </button>
                            <button
                              className="btn btn-secondary btn-icon btn-sm"
                              aria-label={`Increase ${item.name}`}
                              onClick={() => adjustQty(item, 1)}
                            >
                              <Plus size={14} />
                            </button>
                            <button className="btn btn-ghost btn-xs" onClick={() => setAdjusting(item)}>
                              Adjust
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      {adjusting && (
        <AdjustStockModal
          item={adjusting}
          currency={currency}
          onClose={() => setAdjusting(null)}
          onApply={(nextQty) => {
            update((draft) => {
              const target = draft.inventory.find((i) => i.id === adjusting.id);
              if (target) target.quantity = Math.max(0, nextQty);
            });
            setAdjusting(null);
          }}
        />
      )}

      {showAdd && (
        <AddItemModal
          suppliers={suppliers}
          categories={categories}
          onClose={() => setShowAdd(false)}
          onCreate={(item) => {
            update((draft) => {
              draft.inventory.push(item);
            });
            setShowAdd(false);
          }}
        />
      )}
    </>
  );
}

function AdjustStockModal({
  item,
  currency,
  onClose,
  onApply,
}: {
  item: InventoryItem;
  currency: Currency;
  onClose: () => void;
  onApply: (nextQty: number) => void;
}) {
  const [qty, setQty] = useState(item.quantity);
  const delta = qty - item.quantity;

  return (
    <Modal
      open
      onClose={onClose}
      title={`Adjust stock — ${item.name}`}
      footer={
        <>
          <button className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" onClick={() => onApply(qty)}>
            Save quantity
          </button>
        </>
      }
    >
      <div className="col gap-16">
        <div className="row between">
          <span className="muted small">Current on hand</span>
          <span className="semibold">{item.quantity}</span>
        </div>
        <div className="field">
          <label className="label">New quantity</label>
          <div className="inv-stepper">
            <button
              className="btn btn-secondary btn-icon"
              aria-label="Decrease"
              disabled={qty <= 0}
              onClick={() => setQty((q) => Math.max(0, q - 1))}
            >
              <Minus size={16} />
            </button>
            <input
              className="input"
              type="number"
              min={0}
              style={{ width: 110, textAlign: 'center' }}
              value={qty}
              onChange={(e) => setQty(Math.max(0, Number(e.target.value) || 0))}
            />
            <button
              className="btn btn-secondary btn-icon"
              aria-label="Increase"
              onClick={() => setQty((q) => q + 1)}
            >
              <Plus size={16} />
            </button>
          </div>
        </div>
        <div className="row between small">
          <span className="muted">Change</span>
          <span className={delta > 0 ? 'trend-up semibold' : delta < 0 ? 'trend-down semibold' : 'muted'}>
            {delta > 0 ? `+${delta}` : delta}
          </span>
        </div>
        <div className="row between small">
          <span className="muted">Par level</span>
          <span>{item.parLevel}</span>
        </div>
        <div className="row between small">
          <span className="muted">Value on hand</span>
          <span className="semibold">{formatMoney(qty * item.unitPrice, currency)}</span>
        </div>
      </div>
    </Modal>
  );
}

function AddItemModal({
  suppliers,
  categories,
  onClose,
  onCreate,
}: {
  suppliers: Supplier[];
  categories: string[];
  onClose: () => void;
  onCreate: (item: InventoryItem) => void;
}) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState(categories[0] ?? 'Disposables');
  const [sku, setSku] = useState('');
  const [supplierId, setSupplierId] = useState(suppliers[0]?.id ?? '');
  const [unitPrice, setUnitPrice] = useState('0');
  const [quantity, setQuantity] = useState('0');
  const [parLevel, setParLevel] = useState('10');
  const [reorderQty, setReorderQty] = useState('10');
  const [location, setLocation] = useState('Main Supply');
  const [expirationDate, setExpirationDate] = useState('');

  const valid = name.trim().length > 0 && supplierId.length > 0;

  function submit() {
    if (!valid) return;
    const trimmedSku = sku.trim();
    const item: InventoryItem = {
      id: uid('inv'),
      name: name.trim(),
      category,
      sku: trimmedSku || `${category.slice(0, 3).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`,
      supplierId,
      unitPrice: Math.max(0, Number(unitPrice) || 0),
      quantity: Math.max(0, Math.round(Number(quantity) || 0)),
      parLevel: Math.max(0, Math.round(Number(parLevel) || 0)),
      reorderQty: Math.max(1, Math.round(Number(reorderQty) || 1)),
      location: location.trim() || 'Main Supply',
      ...(expirationDate ? { expirationDate } : {}),
    };
    onCreate(item);
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title="Add inventory item"
      footer={
        <>
          <button className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" disabled={!valid} onClick={submit}>
            <PackagePlus size={15} /> Add item
          </button>
        </>
      }
    >
      <div className="grid grid-2">
        <div className="field" style={{ gridColumn: '1 / -1' }}>
          <label className="label">Item name</label>
          <input
            className="input"
            placeholder="e.g. Composite Resin A2 (syringe)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
          />
        </div>
        <div className="field">
          <label className="label">Category</label>
          <input
            className="input"
            list="inv-categories"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          />
          <datalist id="inv-categories">
            {categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </div>
        <div className="field">
          <label className="label">SKU</label>
          <input
            className="input"
            placeholder="Auto-generated if blank"
            value={sku}
            onChange={(e) => setSku(e.target.value)}
          />
        </div>
        <div className="field">
          <label className="label">Supplier</label>
          <select className="select" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label className="label">Unit price</label>
          <input
            className="input"
            type="number"
            min={0}
            step="0.01"
            value={unitPrice}
            onChange={(e) => setUnitPrice(e.target.value)}
          />
        </div>
        <div className="field">
          <label className="label">Quantity on hand</label>
          <input
            className="input"
            type="number"
            min={0}
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
          />
        </div>
        <div className="field">
          <label className="label">Par level</label>
          <input
            className="input"
            type="number"
            min={0}
            value={parLevel}
            onChange={(e) => setParLevel(e.target.value)}
          />
        </div>
        <div className="field">
          <label className="label">Reorder quantity</label>
          <input
            className="input"
            type="number"
            min={1}
            value={reorderQty}
            onChange={(e) => setReorderQty(e.target.value)}
          />
        </div>
        <div className="field">
          <label className="label">Location</label>
          <input
            className="input"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
          />
        </div>
        <div className="field">
          <label className="label">Expiration date (optional)</label>
          <input
            className="input"
            type="date"
            value={expirationDate}
            onChange={(e) => setExpirationDate(e.target.value)}
          />
        </div>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Equipment tab
// ---------------------------------------------------------------------------

function EquipmentTab({
  db,
  update,
  canManage,
}: {
  db: DB;
  update: UpdateFn;
  canManage: boolean;
}) {
  const today = todayISO();
  const serviceDue = db.equipment.filter(
    (e) => e.status === 'service-due' || diffDays(e.nextService, today) < 0,
  ).length;
  const warrantyExpiring = db.equipment.filter(
    (e) => diffDays(e.warrantyExpires, today) <= 60,
  ).length;

  function logService(eq: Equipment) {
    update((draft) => {
      const target = draft.equipment.find((e) => e.id === eq.id);
      if (!target) return;
      const t = todayISO();
      target.lastService = t;
      target.nextService = addDays(t, 180);
      target.status = 'operational';
    });
  }

  return (
    <>
      <div className="grid grid-3" style={{ marginBottom: 18 }}>
        <StatTile
          label="Equipment Tracked"
          value={String(db.equipment.length)}
          icon={<Wrench />}
          color="var(--brand-600)"
          bg="var(--brand-50)"
        />
        <StatTile
          label="Service Due"
          value={String(serviceDue)}
          icon={<CalendarClock />}
          color="var(--amber)"
          bg="#fffbeb"
        />
        <StatTile
          label="Warranty Expiring (60d)"
          value={String(warrantyExpiring)}
          icon={<AlertTriangle />}
          color="var(--rose)"
          bg="#fff1f2"
        />
      </div>

      <SectionCard title="Equipment Registry" icon={<Wrench size={17} color="var(--brand-600)" />}>
        {db.equipment.length === 0 ? (
          <EmptyState icon={<Wrench />} title="No equipment recorded" />
        ) : (
          <div className="inv-equip-grid">
            {db.equipment.map((eq) => {
              const dueDays = diffDays(eq.nextService, today);
              const overdue = dueDays < 0;
              const warrantyDays = diffDays(eq.warrantyExpires, today);
              const warrantyGone = warrantyDays < 0;
              const warrantySoon = warrantyDays >= 0 && warrantyDays <= 60;
              const flagged = overdue || eq.status !== 'operational' || warrantySoon || warrantyGone;
              const sm = EQUIP_STATUS[eq.status];
              return (
                <div key={eq.id} className={`inv-equip-card ${flagged ? 'is-flagged' : ''}`}>
                  <div className="row between gap-8">
                    <div className="grow">
                      <div className="semibold">{eq.name}</div>
                      <div className="tiny muted">
                        {eq.location} · <span className="mono">{eq.serialNumber}</span>
                      </div>
                    </div>
                    <Badge variant={sm.variant} dot>
                      {sm.label}
                    </Badge>
                  </div>

                  <div className="inv-equip-meta">
                    <div>
                      <div className="em-k">Purchased</div>
                      <div className="em-v">{formatDateMed(eq.purchaseDate)}</div>
                    </div>
                    <div>
                      <div className="em-k">Last service</div>
                      <div className="em-v">{formatDateMed(eq.lastService)}</div>
                    </div>
                    <div>
                      <div className="em-k">Next service</div>
                      <div className="em-v">
                        {formatDateMed(eq.nextService)}{' '}
                        {overdue && <Badge variant="warning">Overdue {Math.abs(dueDays)}d</Badge>}
                      </div>
                    </div>
                    <div>
                      <div className="em-k">Warranty</div>
                      <div className="em-v">
                        {formatDateMed(eq.warrantyExpires)}{' '}
                        {warrantyGone ? (
                          <Badge variant="danger">Expired</Badge>
                        ) : warrantySoon ? (
                          <Badge variant="warning">{warrantyDays}d left</Badge>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  {canManage && (
                    <div className="row between">
                      <span className="tiny muted">
                        {overdue ? 'Service overdue' : `Due in ${dueDays}d`}
                      </span>
                      <button className="btn btn-secondary btn-sm" onClick={() => logService(eq)}>
                        <Wrench size={14} /> Log service
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </SectionCard>
    </>
  );
}

// ---------------------------------------------------------------------------
// Purchasing tab
// ---------------------------------------------------------------------------

function PurchasingTab({
  db,
  update,
  canManage,
  supplierName,
  currentUserName,
  onToast,
  currency,
}: {
  db: DB;
  update: UpdateFn;
  canManage: boolean;
  supplierName: (id: string) => string;
  currentUserName: string;
  onToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  currency: Currency;
}) {
  const [viewing, setViewing] = useState<PurchaseOrder | null>(null);

  // Low-stock items grouped by their preferred (assigned) supplier.
  const reorderGroups = useMemo(() => {
    const low = lowStockItems(db);
    const groups = new Map<string, InventoryItem[]>();
    for (const item of low) {
      const arr = groups.get(item.supplierId) ?? [];
      arr.push(item);
      groups.set(item.supplierId, arr);
    }
    return Array.from(groups.entries()).map(([supplierId, items]) => ({
      supplierId,
      items,
      total: items.reduce((s, i) => s + i.reorderQty * i.unitPrice, 0),
    }));
  }, [db]);

  // Spend by supplier from received purchase orders.
  const spend = useMemo(() => {
    const totals = new Map<string, number>();
    for (const po of db.purchaseOrders) {
      if (po.status !== 'received') continue;
      totals.set(po.supplierId, (totals.get(po.supplierId) ?? 0) + po.total);
    }
    const rows = Array.from(totals.entries())
      .map(([supplierId, amount]) => ({ supplierId, amount }))
      .sort((a, b) => b.amount - a.amount);
    const max = rows.reduce((m, r) => Math.max(m, r.amount), 0);
    return { rows, max };
  }, [db.purchaseOrders]);

  function nextPoNumber(): string {
    let max = 2026000;
    for (const po of db.purchaseOrders) {
      const n = Number(po.number.replace(/[^0-9]/g, ''));
      if (Number.isFinite(n) && n > max) max = n;
    }
    return `PO-${max + 1}`;
  }

  function generatePO(group: { supplierId: string; items: InventoryItem[] }) {
    const number = nextPoNumber();
    update((draft) => {
      const lines = group.items.map((i) => ({
        itemId: i.id,
        name: i.name,
        qty: i.reorderQty,
        unitPrice: i.unitPrice,
      }));
      const order: PurchaseOrder = {
        id: uid('po'),
        number,
        supplierId: group.supplierId,
        createdAt: todayISO(),
        status: 'draft',
        lines,
        total: lines.reduce((s, l) => s + l.qty * l.unitPrice, 0),
        createdBy: currentUserName,
      };
      draft.purchaseOrders.push(order);
    });
    onToast(`Draft ${number} created for ${supplierName(group.supplierId)}`, 'success');
  }

  function submitPO(po: PurchaseOrder) {
    update((draft) => {
      const target = draft.purchaseOrders.find((o) => o.id === po.id);
      if (target && target.status === 'draft') target.status = 'submitted';
    });
    onToast(`${po.number} submitted to supplier`, 'success');
    setViewing(null);
  }

  function receivePO(po: PurchaseOrder) {
    update((draft) => {
      const target = draft.purchaseOrders.find((o) => o.id === po.id);
      if (!target || target.status === 'received') return;
      target.status = 'received';
      for (const line of target.lines) {
        const item = draft.inventory.find((i) => i.id === line.itemId);
        if (item) item.quantity += line.qty;
      }
    });
    onToast(`${po.number} received — stock updated`, 'success');
    setViewing(null);
  }

  const orders = useMemo(
    () => [...db.purchaseOrders].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)),
    [db.purchaseOrders],
  );

  return (
    <>
      <div className="grid grid-2" style={{ alignItems: 'start', gap: 18, marginBottom: 18 }}>
        <SectionCard
          title="Reorder Needed"
          icon={<AlertTriangle size={17} color="var(--amber)" />}
          actions={<Badge variant={reorderGroups.length ? 'warning' : 'success'}>{lowStockItems(db).length} low</Badge>}
        >
          {reorderGroups.length === 0 ? (
            <EmptyState
              icon={<PackageCheck />}
              title="Everything is stocked"
              message="No supplies are at or below their par level."
            />
          ) : (
            <div>
              {reorderGroups.map((group) => (
                <div key={group.supplierId} className="inv-reorder-group">
                  <div className="row between gap-8">
                    <div className="grow">
                      <div className="semibold">{supplierName(group.supplierId)}</div>
                      <div className="tiny muted">
                        {group.items.length} item{group.items.length === 1 ? '' : 's'} · est.{' '}
                        {formatMoney(group.total, currency, { decimals: false })}
                      </div>
                    </div>
                    {canManage && (
                      <button className="btn btn-primary btn-sm" onClick={() => generatePO(group)}>
                        <ShoppingCart size={14} /> Generate PO
                      </button>
                    )}
                  </div>
                  <div className="inv-reorder-items">
                    {group.items.map((i) => (
                      <span key={i.id} className="chip">
                        {i.name} · {i.quantity}/{i.parLevel} → +{i.reorderQty}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard title="Spend by Supplier" icon={<TrendingUp size={17} color="var(--emerald)" />}>
          {spend.rows.length === 0 ? (
            <EmptyState icon={<TrendingUp />} title="No received orders yet" />
          ) : (
            <div>
              {spend.rows.map((r) => (
                <div key={r.supplierId} className="inv-spend-row">
                  <span className="inv-spend-label truncate">{supplierName(r.supplierId)}</span>
                  <span className="inv-spend-track">
                    <span style={{ width: `${spend.max ? (r.amount / spend.max) * 100 : 0}%` }} />
                  </span>
                  <span className="inv-spend-amt">{formatMoneyCompact(r.amount, currency)}</span>
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      </div>

      <SectionCard
        title="Purchase Orders"
        icon={<ClipboardList size={17} color="var(--brand-600)" />}
        actions={<Badge variant="neutral">{orders.length} total</Badge>}
      >
        {orders.length === 0 ? (
          <EmptyState
            icon={<ShoppingCart />}
            title="No purchase orders yet"
            message={canManage ? 'Generate one from the reorder panel above.' : undefined}
          />
        ) : (
          <table className="table table-hover">
            <thead>
              <tr>
                <th>Number</th>
                <th>Supplier</th>
                <th>Created</th>
                <th className="right">Lines</th>
                <th className="right">Total</th>
                <th>Status</th>
                <th className="right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((po) => {
                const sm = PO_STATUS[po.status];
                return (
                  <tr key={po.id} onClick={() => setViewing(po)}>
                    <td className="semibold mono">{po.number}</td>
                    <td className="small">{supplierName(po.supplierId)}</td>
                    <td className="small muted">{formatDateMed(po.createdAt)}</td>
                    <td className="right">{po.lines.length}</td>
                    <td className="right semibold">{formatMoney(po.total, currency)}</td>
                    <td>
                      <Badge variant={sm.variant} dot>
                        {sm.label}
                      </Badge>
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <div className="inv-row-actions">
                        {canManage && po.status === 'draft' && (
                          <button className="btn btn-secondary btn-xs" onClick={() => submitPO(po)}>
                            <Send size={13} /> Submit
                          </button>
                        )}
                        {canManage && po.status !== 'received' && (
                          <button className="btn btn-primary btn-xs" onClick={() => receivePO(po)}>
                            <Truck size={13} /> Receive
                          </button>
                        )}
                        <button className="btn btn-ghost btn-xs" onClick={() => setViewing(po)}>
                          View
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </SectionCard>

      {viewing && (
        <Modal
          open
          onClose={() => setViewing(null)}
          size="lg"
          title={`Purchase Order ${viewing.number}`}
          footer={
            <>
              <button className="btn btn-secondary" onClick={() => setViewing(null)}>
                Close
              </button>
              {canManage && viewing.status === 'draft' && (
                <button className="btn btn-secondary" onClick={() => submitPO(viewing)}>
                  <Send size={15} /> Submit
                </button>
              )}
              {canManage && viewing.status !== 'received' && (
                <button className="btn btn-primary" onClick={() => receivePO(viewing)}>
                  <Truck size={15} /> Mark received
                </button>
              )}
            </>
          }
        >
          <div className="row between gap-12" style={{ marginBottom: 14 }}>
            <div>
              <div className="eyebrow">Supplier</div>
              <div className="semibold">{supplierName(viewing.supplierId)}</div>
            </div>
            <div>
              <div className="eyebrow">Created</div>
              <div className="semibold">{formatDateMed(viewing.createdAt)}</div>
            </div>
            <div>
              <div className="eyebrow">By</div>
              <div className="semibold">{viewing.createdBy}</div>
            </div>
            <div>
              <div className="eyebrow">Status</div>
              <Badge variant={PO_STATUS[viewing.status].variant} dot>
                {PO_STATUS[viewing.status].label}
              </Badge>
            </div>
          </div>
          <table className="table">
            <thead>
              <tr>
                <th>Item</th>
                <th className="right">Qty</th>
                <th className="right">Unit price</th>
                <th className="right">Line total</th>
              </tr>
            </thead>
            <tbody>
              {viewing.lines.map((line) => (
                <tr key={line.itemId}>
                  <td className="semibold">{line.name}</td>
                  <td className="right">{line.qty}</td>
                  <td className="right">{formatMoney(line.unitPrice, currency)}</td>
                  <td className="right">{formatMoney(line.qty * line.unitPrice, currency)}</td>
                </tr>
              ))}
              <tr className="inv-po-totalrow">
                <td colSpan={3} className="right">
                  Total
                </td>
                <td className="right">{formatMoney(viewing.total, currency)}</td>
              </tr>
            </tbody>
          </table>
          {!canManage && (
            <div className="inv-readonly" style={{ marginTop: 14 }}>
              <Eye /> View only — your role can't modify purchase orders.
            </div>
          )}
        </Modal>
      )}
    </>
  );
}
