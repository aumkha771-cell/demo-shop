import React, { useMemo, useState, useEffect, useRef } from "react";

// ------------------------------------------------------------
// Web App ตัวอย่าง (ไฟล์เดียว) ครบ 8 ระบบหลัก
// - ไม่มีแบ็กเอนด์: เก็บสถานะใน localStorage + useState
// - ใช้ Tailwind คลาสล้วน (ไม่พึ่ง lib อื่น เพื่อให้รันในแคนวาสได้ทันที)
// - ระบบ: Auth, Profile, Catalog+Search, Cart+Coupon, Checkout, Payment Mock,
//         Orders+Tracking, Notifications, Support Chat (รวม Admin mini-console)
// ------------------------------------------------------------

// -------------------- Utilities --------------------
const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);

const saveLS = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const loadLS = (k, d) => {
  try {
    const v = localStorage.getItem(k);
    return v ? JSON.parse(v) : d;
  } catch {
    return d;
  }
};

const money = (n) => n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// -------------------- Mock Data --------------------
const initialProducts = [
  { id: "p1", name: "Wireless Headphones", price: 1990, stock: 15, cat: "Electronics", rating: 4.5, tags: ["bluetooth", "audio"] },
  { id: "p2", name: "Mechanical Keyboard", price: 2590, stock: 9, cat: "Electronics", rating: 4.7, tags: ["keyboard", "gaming"] },
  { id: "p3", name: "Ergonomic Chair", price: 5990, stock: 5, cat: "Furniture", rating: 4.3, tags: ["chair", "office"] },
  { id: "p4", name: "Stainless Water Bottle", price: 390, stock: 42, cat: "Lifestyle", rating: 4.2, tags: ["bottle", "sport"] },
  { id: "p5", name: "USB-C Hub 6-in-1", price: 1290, stock: 20, cat: "Electronics", rating: 4.1, tags: ["usb-c", "adapter"] },
];

const initialCoupons = [
  { code: "WELCOME10", type: "percent", value: 10, min: 0 },
  { code: "SHIPFREE", type: "shipping", value: 50, min: 800 }, // ลดค่าส่ง 50 เมื่อยอดถึง 800
  { code: "SAVE100", type: "fixed", value: 100, min: 1200 },
];

// -------------------- App --------------------
export default function App() {
  // App State
  const [tab, setTab] = useState("shop");
  const [products, setProducts] = useState(loadLS("products", initialProducts));
  const [coupons, setCoupons] = useState(loadLS("coupons", initialCoupons));
  const [users, setUsers] = useState(loadLS("users", [
    { id: "u-admin", email: "admin@example.com", name: "Admin", role: "admin", password: "admin" },
  ]));
  const [session, setSession] = useState(loadLS("session", { userId: null }));
  const [cart, setCart] = useState(loadLS("cart", [])); // [{id, qty}]
  const [addr, setAddr] = useState(loadLS("addr", { fullname: "", phone: "", line1: "", district: "", province: "", zip: "" }));
  const [shipMethod, setShipMethod] = useState(loadLS("shipMethod", "standard"));
  const [payMethod, setPayMethod] = useState(loadLS("payMethod", "cod"));
  const [appliedCoupon, setAppliedCoupon] = useState(loadLS("appliedCoupon", ""));
  const [orders, setOrders] = useState(loadLS("orders", [])); // list of {id, items, total, status, track, createdAt}
  const [notes, setNotes] = useState(loadLS("notes", [])); // notifications log
  const [supportMsgs, setSupportMsgs] = useState(loadLS("supportMsgs", []));

  // persist
  useEffect(() => saveLS("products", products), [products]);
  useEffect(() => saveLS("coupons", coupons), [coupons]);
  useEffect(() => saveLS("users", users), [users]);
  useEffect(() => saveLS("session", session), [session]);
  useEffect(() => saveLS("cart", cart), [cart]);
  useEffect(() => saveLS("addr", addr), [addr]);
  useEffect(() => saveLS("shipMethod", shipMethod), [shipMethod]);
  useEffect(() => saveLS("payMethod", payMethod), [payMethod]);
  useEffect(() => saveLS("appliedCoupon", appliedCoupon), [appliedCoupon]);
  useEffect(() => saveLS("orders", orders), [orders]);
  useEffect(() => saveLS("notes", notes), [notes]);
  useEffect(() => saveLS("supportMsgs", supportMsgs), [supportMsgs]);

  const me = useMemo(() => users.find(u => u.id === session.userId) || null, [users, session]);

  // -------------------- Catalog + Search --------------------
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("all");
  const cats = useMemo(() => ["all", ...Array.from(new Set(products.map(p => p.cat)))], [products]);
  const filtered = useMemo(() => {
    return products.filter(p =>
      (cat === "all" || p.cat === cat) &&
      (q.trim() === "" || p.name.toLowerCase().includes(q.toLowerCase()) || p.tags.some(t => t.includes(q.toLowerCase())))
    );
  }, [products, q, cat]);

  // -------------------- Cart + Coupon --------------------
  const cartDetailed = useMemo(() => cart.map(ci => ({ ...products.find(p => p.id === ci.id), qty: ci.qty })), [cart, products]);
  const subtotal = useMemo(() => cartDetailed.reduce((s, i) => s + i.price * i.qty, 0), [cartDetailed]);
  const shipping = useMemo(() => (shipMethod === "express" ? 90 : 50), [shipMethod]);
  const couponObj = useMemo(() => coupons.find(c => c.code === appliedCoupon) || null, [coupons, appliedCoupon]);
  const couponDiscount = useMemo(() => {
    if (!couponObj) return 0;
    if (subtotal < (couponObj.min || 0)) return 0;
    if (couponObj.type === "percent") return subtotal * (couponObj.value / 100);
    if (couponObj.type === "fixed") return couponObj.value;
    if (couponObj.type === "shipping") return Math.min(shipping, couponObj.value);
    return 0;
  }, [couponObj, subtotal, shipping]);
  const total = useMemo(() => Math.max(0, subtotal + shipping - couponDiscount), [subtotal, shipping, couponDiscount]);

  const addToCart = (id, qty = 1) => setCart(prev => {
    const has = prev.find(i => i.id === id);
    if (has) return prev.map(i => i.id === id ? { ...i, qty: i.qty + qty } : i);
    return [...prev, { id, qty }];
  });
  const setQty = (id, qty) => setCart(prev => prev.map(i => i.id === id ? { ...i, qty: Math.max(1, qty) } : i));
  const removeItem = (id) => setCart(prev => prev.filter(i => i.id !== id));
  const clearCart = () => setCart([]);

  // -------------------- Auth & Profile --------------------
  const [authView, setAuthView] = useState("login");
  const [formAuth, setFormAuth] = useState({ email: "", password: "", name: "" });

  const login = () => {
    const u = users.find(u => u.email === formAuth.email && u.password === formAuth.password);
    if (!u) return notify("error", "อีเมลหรือรหัสผ่านไม่ถูกต้อง");
    setSession({ userId: u.id });
    notify("info", `ยินดีต้อนรับ ${u.name || u.email}`);
    setTab("shop");
  };

  const register = () => {
    if (!formAuth.email || !formAuth.password) return notify("error", "กรอกอีเมลและรหัสผ่าน");
    if (users.some(u => u.email === formAuth.email)) return notify("error", "อีเมลนี้ถูกใช้แล้ว");
    const u = { id: uid(), email: formAuth.email, password: formAuth.password, name: formAuth.name || formAuth.email, role: "user" };
    setUsers(prev => [...prev, u]);
    setSession({ userId: u.id });
    notify("success", "สมัครสมาชิกสำเร็จ");
    setTab("shop");
  };

  const logout = () => { setSession({ userId: null }); };

  // -------------------- Checkout + Payment Mock --------------------
  const [payState, setPayState] = useState("idle"); // idle | processing
  const doCheckout = () => {
    if (!me) return setTab("auth");
    if (cart.length === 0) return notify("error", "ตะกร้าว่างเปล่า");
    setPayState("processing");
    setTimeout(() => {
      const ok = Math.random() > 0.15; // โอกาสสำเร็จ 85%
      if (!ok) {
        setPayState("idle");
        notify("error", "ชำระเงินไม่สำเร็จ ลองอีกครั้ง");
        return;
      }
      // สร้างออเดอร์
      const orderId = "OD" + uid().slice(0, 6).toUpperCase();
      const newOrder = {
        id: orderId,
        userId: me.id,
        items: cartDetailed.map(({ id, name, price, qty }) => ({ id, name, price, qty })),
        subtotal, shipping, coupon: appliedCoupon || null,
        total, status: "paid",
        track: "TRK" + uid().slice(0, 6).toUpperCase(),
        createdAt: new Date().toISOString(),
        address: addr,
        payMethod,
      };
      setOrders(prev => [newOrder, ...prev]);
      clearCart();
      setAppliedCoupon("");
      setPayState("idle");
      notify("success", `ชำระเงินสำเร็จ! เลขออเดอร์ ${orderId}`);
      setTab("orders");
    }, 1200);
  };

  // -------------------- Notifications --------------------
  const notify = (type, text) => {
    const n = { id: uid(), type, text, time: new Date().toLocaleString() };
    setNotes(prev => [n, ...prev]);
  };

  // -------------------- Support Chat (mock bot) --------------------
  const [chatText, setChatText] = useState("");
  const chatEndRef = useRef(null);
  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [supportMsgs]);

  const botReply = (msg) => {
    const lower = msg.toLowerCase();
    if (lower.includes("ส่งของ") || lower.includes("tracking") || lower.includes("ตามของ")) return "พิมพ์เลขออเดอร์ (เช่น ODXXXXXX) แล้วฉันจะลองเช็คให้ค่ะ";
    if (lower.startsWith("od")) {
      const od = orders.find(o => o.id.toLowerCase() === lower);
      return od ? `สถานะออเดอร์ ${od.id}: ${od.status} / เลขติดตาม ${od.track}` : "ไม่พบบันทึกออเดอร์นี้นะคะ";
    }
    if (lower.includes("คืนเงิน") || lower.includes("ยกเลิก")) return "หากยังไม่จัดส่ง สามารถยกเลิกได้จากหน้า Orders ค่ะ";
    return "สวัสดีค่ะ มีอะไรให้ช่วยไหมคะ 😊";
  };

  const sendChat = () => {
    if (!chatText.trim()) return;
    const userMsg = { id: uid(), role: "user", text: chatText.trim(), time: new Date().toLocaleTimeString() };
    setSupportMsgs(prev => [...prev, userMsg]);
    setChatText("");
    setTimeout(() => {
      const reply = { id: uid(), role: "bot", text: botReply(userMsg.text), time: new Date().toLocaleTimeString() };
      setSupportMsgs(prev => [...prev, reply]);
    }, 500);
  };

  // -------------------- Admin Mini Console --------------------
  const isAdmin = me?.role === "admin";
  const [newProd, setNewProd] = useState({ name: "", price: 0, stock: 0, cat: "", tags: "" });
  const [newCoupon, setNewCoupon] = useState({ code: "", type: "percent", value: 0, min: 0 });

  const addProduct = () => {
    if (!newProd.name || newProd.price <= 0) return notify("error", "ระบุชื่อและราคาที่ถูกต้อง");
    const p = { id: uid(), name: newProd.name, price: Number(newProd.price), stock: Number(newProd.stock||0), cat: newProd.cat || "Other", rating: 4.0, tags: newProd.tags.split(",").map(s=>s.trim()).filter(Boolean) };
    setProducts(prev => [p, ...prev]);
    setNewProd({ name: "", price: 0, stock: 0, cat: "", tags: "" });
    notify("success", "เพิ่มสินค้าแล้ว");
  };
  const delProduct = (id) => setProducts(prev => prev.filter(p => p.id !== id));

  const addCoupon = () => {
    if (!newCoupon.code) return notify("error", "ระบุโค้ดคูปอง");
    if (coupons.some(c => c.code === newCoupon.code)) return notify("error", "โค้ดซ้ำ");
    setCoupons(prev => [{ ...newCoupon, value: Number(newCoupon.value||0), min: Number(newCoupon.min||0) }, ...prev]);
    setNewCoupon({ code: "", type: "percent", value: 0, min: 0 });
    notify("success", "เพิ่มคูปองแล้ว");
  };
  const delCoupon = (code) => setCoupons(prev => prev.filter(c => c.code !== code));
  const setRole = (uidTarget, role) => setUsers(prev => prev.map(u => u.id === uidTarget ? { ...u, role } : u));

  // -------------------- UI --------------------
  return (
    <div className="min-h-screen bg-gray-50 text-gray-800">
      {/* Topbar */}
      <header className="sticky top-0 z-30 bg-white/80 backdrop-blur border-b border-gray-200">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center gap-3">
          <span className="text-xl font-black tracking-tight">DemoShop</span>
          <nav className="ml-4 flex flex-wrap gap-2 text-sm">
            {[
              ["shop", "หน้าแรก"],
              ["cart", "ตะกร้า"],
              ["checkout", "เช็คเอาต์"],
              ["orders", "Orders"],
              ["support", "ซัพพอร์ต"],
              ["notifications", "แจ้งเตือน"],
              ["admin", "Admin"],
              ["auth", "บัญชี"],
            ].map(([k, label]) => (
              <button key={k} onClick={() => setTab(k)}
                className={`px-3 py-1 rounded-full border ${tab===k?"bg-gray-900 text-white border-gray-900":"bg-white hover:bg-gray-100 border-gray-300"}`}>
                {label}
              </button>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <span className="text-sm">{me?`👤 ${me.name} (${me.role})`:"Guest"}</span>
            <button onClick={()=> setTab("cart")} className="text-sm underline">Cart ({cart.reduce((s,i)=>s+i.qty,0)})</button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6">
        {tab === "shop" && (
          <section>
            <h2 className="text-2xl font-bold mb-4">แคตตาล็อกสินค้า</h2>

            <div className="flex flex-wrap gap-3 items-center mb-4">
              <input value={q} onChange={e=>setQ(e.target.value)} placeholder="ค้นหาสินค้า/แท็ก" className="px-3 py-2 border rounded w-60" />
              <select value={cat} onChange={e=>setCat(e.target.value)} className="px-3 py-2 border rounded">
                {cats.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
              <span className="text-sm text-gray-500">{filtered.length} รายการ</span>
            </div>

            <div className="grid md:grid-cols-3 gap-4">
              {filtered.map(p => (
                <div key={p.id} className="bg-white rounded-2xl border p-4 flex flex-col">
                  <div className="aspect-video rounded-xl bg-gradient-to-br from-gray-200 to-gray-300 mb-3 flex items-center justify-center text-gray-600">{p.cat}</div>
                  <div className="font-semibold">{p.name}</div>
                  <div className="text-sm text-gray-500">⭐ {p.rating} • คงเหลือ {p.stock}</div>
                  <div className="mt-1 text-lg font-bold">฿{money(p.price)}</div>
                  <div className="mt-3 flex gap-2">
                    <button onClick={()=>addToCart(p.id,1)} className="px-3 py-2 rounded bg-gray-900 text-white">เพิ่มลงตะกร้า</button>
                    <button onClick={()=>{ addToCart(p.id,1); setTab("cart"); }} className="px-3 py-2 rounded border">ซื้อเลย</button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {tab === "cart" && (
          <section>
            <h2 className="text-2xl font-bold mb-4">ตะกร้าสินค้า</h2>
            {cartDetailed.length===0? (
              <div className="p-6 bg-white border rounded-xl">ตะกร้าว่าง — เลือกสินค้าได้ที่หน้าแรก</div>
            ):(
              <div className="grid md:grid-cols-3 gap-4">
                <div className="md:col-span-2 bg-white border rounded-xl p-4">
                  {cartDetailed.map(i=> (
                    <div key={i.id} className="flex items-center gap-3 py-2 border-b last:border-b-0">
                      <div className="w-16 h-16 rounded-lg bg-gray-200" />
                      <div className="flex-1">
                        <div className="font-medium">{i.name}</div>
                        <div className="text-sm text-gray-500">฿{money(i.price)} • สต็อก {i.stock}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button onClick={()=>setQty(i.id, i.qty-1)} className="px-2 py-1 border rounded">-</button>
                        <input value={i.qty} onChange={e=>setQty(i.id, Number(e.target.value||1))} className="w-14 text-center border rounded py-1" />
                        <button onClick={()=>setQty(i.id, i.qty+1)} className="px-2 py-1 border rounded">+</button>
                      </div>
                      <div className="w-24 text-right font-semibold">฿{money(i.price*i.qty)}</div>
                      <button onClick={()=>removeItem(i.id)} className="text-sm text-red-600 underline ml-2">ลบ</button>
                    </div>
                  ))}
                </div>
                <div className="bg-white border rounded-xl p-4 space-y-2">
                  <div className="flex justify-between"><span>ยอดย่อย</span><span>฿{money(subtotal)}</span></div>
                  <div className="flex justify-between"><span>ค่าส่ง</span><span>฿{money(shipping)}</span></div>
                  <div className="flex items-center gap-2">
                    <input value={appliedCoupon} onChange={e=>setAppliedCoupon(e.target.value.toUpperCase())} placeholder="โค้ดคูปอง" className="flex-1 px-3 py-2 border rounded" />
                    <button onClick={()=> notify(couponObj?"success":"error", couponObj?`ใช้คูปอง ${appliedCoupon}`:"โค้ดไม่ถูกต้อง") } className="px-3 py-2 border rounded">ใช้</button>
                  </div>
                  <div className="flex justify-between"><span>ส่วนลดคูปอง</span><span>- ฿{money(couponDiscount)}</span></div>
                  <div className="border-t pt-2 flex justify-between font-bold text-lg"><span>รวม</span><span>฿{money(total)}</span></div>
                  <div className="flex gap-2 pt-2">
                    <button onClick={()=>setTab("checkout")} className="flex-1 px-3 py-2 rounded bg-gray-900 text-white">ไปเช็คเอาต์</button>
                    <button onClick={clearCart} className="px-3 py-2 rounded border">ล้างตะกร้า</button>
                  </div>
                </div>
              </div>
            )}
          </section>
        )}

        {tab === "checkout" && (
          <section className="grid md:grid-cols-3 gap-4">
            <div className="md:col-span-2 bg-white border rounded-xl p-4">
              <h2 className="text-2xl font-bold mb-4">เช็คเอาต์</h2>
              {!me && (
                <div className="p-3 mb-4 text-sm bg-yellow-50 border rounded">กรุณาเข้าสู่ระบบก่อนชำระเงิน</div>
              )}
              <div className="grid md:grid-cols-2 gap-3">
                <input className="px-3 py-2 border rounded" placeholder="ชื่อ-สกุล" value={addr.fullname} onChange={e=>setAddr({...addr, fullname:e.target.value})} />
                <input className="px-3 py-2 border rounded" placeholder="โทรศัพท์" value={addr.phone} onChange={e=>setAddr({...addr, phone:e.target.value})} />
                <input className="px-3 py-2 border rounded md:col-span-2" placeholder="ที่อยู่" value={addr.line1} onChange={e=>setAddr({...addr, line1:e.target.value})} />
                <input className="px-3 py-2 border rounded" placeholder="อำเภอ/เขต" value={addr.district} onChange={e=>setAddr({...addr, district:e.target.value})} />
                <input className="px-3 py-2 border rounded" placeholder="จังหวัด" value={addr.province} onChange={e=>setAddr({...addr, province:e.target.value})} />
                <input className="px-3 py-2 border rounded" placeholder="รหัสไปรษณีย์" value={addr.zip} onChange={e=>setAddr({...addr, zip:e.target.value})} />
              </div>

              <div className="mt-4">
                <div className="font-semibold mb-2">วิธีจัดส่ง</div>
                <div className="flex gap-2">
                  <button onClick={()=>setShipMethod("standard")} className={`px-3 py-2 border rounded ${shipMethod==='standard'?'bg-gray-900 text-white':''}`}>มาตรฐาน (฿50)</button>
                  <button onClick={()=>setShipMethod("express")} className={`px-3 py-2 border rounded ${shipMethod==='express'?'bg-gray-900 text-white':''}`}>ด่วน (฿90)</button>
                </div>
              </div>

              <div className="mt-4">
                <div className="font-semibold mb-2">วิธีชำระเงิน</div>
                <div className="flex gap-2">
                  {[
                    ["cod","เก็บเงินปลายทาง"],
                    ["card","บัตรเครดิต/เดบิต"],
                    ["promptpay","พร้อมเพย์"],
                  ].map(([k,label]) => (
                    <button key={k} onClick={()=>setPayMethod(k)} className={`px-3 py-2 border rounded ${payMethod===k?'bg-gray-900 text-white':''}`}>{label}</button>
                  ))}
                </div>
              </div>

              <div className="mt-6">
                <button disabled={payState!=="idle"} onClick={doCheckout} className="px-4 py-3 rounded bg-green-600 text-white disabled:opacity-60">
                  {payState==="idle"?"ยืนยันและชำระเงิน":"กำลังชำระเงิน..."}
                </button>
              </div>
            </div>

            <div className="bg-white border rounded-xl p-4 h-fit">
              <div className="font-semibold mb-2">สรุปรายการ</div>
              {cartDetailed.map(i=> (
                <div key={i.id} className="flex justify-between text-sm py-1"><span>{i.name} × {i.qty}</span><span>฿{money(i.price*i.qty)}</span></div>
              ))}
              <div className="flex justify-between mt-2"><span>ยอดย่อย</span><span>฿{money(subtotal)}</span></div>
              <div className="flex justify-between"><span>ค่าส่ง</span><span>฿{money(shipping)}</span></div>
              <div className="flex justify-between"><span>ส่วนลดคูปอง</span><span>- ฿{money(couponDiscount)}</span></div>
              <div className="border-t mt-2 pt-2 flex justify-between font-bold"><span>รวม</span><span>฿{money(total)}</span></div>
            </div>
          </section>
        )}

        {tab === "orders" && (
          <section>
            <h2 className="text-2xl font-bold mb-3">คำสั่งซื้อของฉัน</h2>
            {orders.filter(o=>!me || o.userId===me?.id || isAdmin).length===0 ? (
              <div className="p-4 bg-white border rounded-xl">ยังไม่มีคำสั่งซื้อ</div>
            ) : (
              <div className="space-y-3">
                {orders.filter(o=>!me || o.userId===me?.id || isAdmin).map(o=> (
                  <div key={o.id} className="bg-white border rounded-xl p-4">
                    <div className="flex flex-wrap gap-2 items-center justify-between">
                      <div className="font-semibold">ออเดอร์ {o.id}</div>
                      <div className="text-sm text-gray-500">{new Date(o.createdAt).toLocaleString()}</div>
                    </div>
                    <div className="text-sm text-gray-600">สถานะ: <span className="font-medium">{o.status}</span> • Tracking: <span className="font-mono">{o.track}</span></div>
                    <div className="mt-2 text-sm">
                      {o.items.map(i=> <div key={i.id} className="flex justify-between"><span>{i.name} × {i.qty}</span><span>฿{money(i.price*i.qty)}</span></div>)}
                    </div>
                    <div className="mt-2 flex justify-between font-semibold"><span>รวมสุทธิ</span><span>฿{money(o.total)}</span></div>
                    {isAdmin && (
                      <div className="mt-3 flex gap-2">
                        {[
                          ["paid","ชำระแล้ว"],
                          ["packing","กำลังแพ็ก"],
                          ["shipped","จัดส่งแล้ว"],
                          ["delivered","จัดส่งสำเร็จ"],
                          ["refunded","คืนเงิน"],
                          ["cancelled","ยกเลิก"],
                        ].map(([k,label]) => (
                          <button key={k} onClick={()=> setOrders(prev => prev.map(x => x.id===o.id?{...x,status:k}:x))} className={`px-2 py-1 text-xs border rounded ${o.status===k?'bg-gray-900 text-white':''}`}>{label}</button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {tab === "notifications" && (
          <section>
            <h2 className="text-2xl font-bold mb-3">ศูนย์การแจ้งเตือน</h2>
            <div className="space-y-2">
              {notes.length===0? <div className="p-4 bg-white border rounded-xl">ยังไม่มีการแจ้งเตือน</div> :
                notes.map(n => (
                  <div key={n.id} className={`p-3 border rounded-xl bg-white flex justify-between ${n.type==='error'?'border-red-300':n.type==='success'?'border-green-300':n.type==='info'?'border-blue-300':'border-gray-200'}`}>
                    <div>
                      <div className="font-medium">{n.text}</div>
                      <div className="text-xs text-gray-500">{n.time}</div>
                    </div>
                    <span className="text-xs uppercase tracking-wide text-gray-500">{n.type}</span>
                  </div>
                ))}
            </div>
          </section>
        )}

        {tab === "support" && (
          <section className="grid md:grid-cols-3 gap-4">
            <div className="md:col-span-2 bg-white border rounded-xl h-[520px] flex flex-col">
              <div className="p-3 border-b font-semibold">แชทซัพพอร์ต</div>
              <div className="flex-1 overflow-auto p-3 space-y-2">
                {supportMsgs.length===0 && <div className="text-sm text-gray-500">เริ่มต้นพิมพ์ข้อความเพื่อคุยกับบอท</div>}
                {supportMsgs.map(m => (
                  <div key={m.id} className={`max-w-[80%] p-2 rounded-xl ${m.role==='user'?'bg-gray-900 text-white ml-auto':'bg-gray-100'}`}>
                    <div className="text-sm whitespace-pre-wrap">{m.text}</div>
                    <div className="text-[10px] opacity-70 mt-1">{m.time}</div>
                  </div>
                ))}
                <div ref={chatEndRef} />
              </div>
              <div className="p-3 border-t flex gap-2">
                <input value={chatText} onChange={e=>setChatText(e.target.value)} onKeyDown={e=> e.key==='Enter' && sendChat()} className="flex-1 px-3 py-2 border rounded" placeholder="พิมพ์ข้อความ... (ลองพิมพ์ ODxxxxxx เพื่อตามของ)" />
                <button onClick={sendChat} className="px-3 py-2 rounded bg-gray-900 text-white">ส่ง</button>
              </div>
            </div>

            <div className="bg-white border rounded-xl p-4 h-fit">
              <div className="font-semibold mb-2">FAQ ยอดนิยม</div>
              <ul className="list-disc pl-5 text-sm space-y-1">
                <li>การยกเลิก/คืนเงินทำอย่างไร?</li>
                <li>ต้องการใบกำกับภาษี</li>
                <li>เช็คสถานะแพ็กของ</li>
              </ul>
            </div>
          </section>
        )}

        {tab === "admin" && (
          <section>
            {!isAdmin ? (
              <div className="p-4 bg-white border rounded-xl">ต้องเป็นแอดมินเท่านั้น (เข้าสู่ระบบเป็น <span className="font-mono">admin@example.com / admin</span>)</div>
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                <div className="bg-white border rounded-xl p-4">
                  <div className="font-semibold mb-3">จัดการสินค้า</div>
                  <div className="grid grid-cols-2 gap-2 mb-3">
                    <input className="px-3 py-2 border rounded" placeholder="ชื่อ" value={newProd.name} onChange={e=>setNewProd({...newProd, name:e.target.value})} />
                    <input type="number" className="px-3 py-2 border rounded" placeholder="ราคา" value={newProd.price} onChange={e=>setNewProd({...newProd, price:e.target.value})} />
                    <input type="number" className="px-3 py-2 border rounded" placeholder="สต็อก" value={newProd.stock} onChange={e=>setNewProd({...newProd, stock:e.target.value})} />
                    <input className="px-3 py-2 border rounded" placeholder="หมวดหมู่" value={newProd.cat} onChange={e=>setNewProd({...newProd, cat:e.target.value})} />
                    <input className="px-3 py-2 border rounded col-span-2" placeholder="แท็ก (คั่นด้วย ,)" value={newProd.tags} onChange={e=>setNewProd({...newProd, tags:e.target.value})} />
                  </div>
                  <button onClick={addProduct} className="px-3 py-2 rounded bg-gray-900 text-white">เพิ่มสินค้า</button>
                  <div className="mt-4 space-y-2 max-h-64 overflow-auto">
                    {products.map(p => (
                      <div key={p.id} className="flex items-center justify-between border rounded p-2">
                        <div className="text-sm">{p.name} • ฿{money(p.price)} • {p.cat}</div>
                        <button onClick={()=>delProduct(p.id)} className="text-xs text-red-600 underline">ลบ</button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white border rounded-xl p-4">
                  <div className="font-semibold mb-3">คูปอง/โปรโมชัน</div>
                  <div className="grid grid-cols-2 gap-2 mb-3">
                    <input className="px-3 py-2 border rounded" placeholder="โค้ด" value={newCoupon.code} onChange={e=>setNewCoupon({...newCoupon, code:e.target.value.toUpperCase()})} />
                    <select className="px-3 py-2 border rounded" value={newCoupon.type} onChange={e=>setNewCoupon({...newCoupon, type:e.target.value})}>
                      <option value="percent">เปอร์เซ็นต์</option>
                      <option value="fixed">ลดเป็นจำนวนเงิน</option>
                      <option value="shipping">ลดค่าส่ง</option>
                    </select>
                    <input type="number" className="px-3 py-2 border rounded" placeholder="มูลค่า" value={newCoupon.value} onChange={e=>setNewCoupon({...newCoupon, value:e.target.value})} />
                    <input type="number" className="px-3 py-2 border rounded" placeholder="ยอดขั้นต่ำ" value={newCoupon.min} onChange={e=>setNewCoupon({...newCoupon, min:e.target.value})} />
                  </div>
                  <button onClick={addCoupon} className="px-3 py-2 rounded bg-gray-900 text-white">เพิ่มคูปอง</button>
                  <div className="mt-4 space-y-2 max-h-64 overflow-auto">
                    {coupons.map(c => (
                      <div key={c.code} className="flex items-center justify-between border rounded p-2">
                        <div className="text-sm">{c.code} • {c.type} • {c.value} • min {c.min}</div>
                        <button onClick={()=>delCoupon(c.code)} className="text-xs text-red-600 underline">ลบ</button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white border rounded-xl p-4 md:col-span-2">
                  <div className="font-semibold mb-3">ผู้ใช้ & สิทธิ์</div>
                  <div className="space-y-2 max-h-64 overflow-auto">
                    {users.map(u => (
                      <div key={u.id} className="flex items-center justify-between border rounded p-2">
                        <div className="text-sm">{u.name} • {u.email} • <span className="font-medium">{u.role}</span></div>
                        <div className="flex gap-2">
                          <button onClick={()=>setRole(u.id, "user")} className={`px-2 py-1 text-xs border rounded ${u.role==='user'?'bg-gray-900 text-white':''}`}>user</button>
                          <button onClick={()=>setRole(u.id, "admin")} className={`px-2 py-1 text-xs border rounded ${u.role==='admin'?'bg-gray-900 text-white':''}`}>admin</button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </section>
        )}

        {tab === "auth" && (
          <section className="max-w-xl mx-auto">
            <h2 className="text-2xl font-bold mb-4">บัญชีผู้ใช้</h2>
            {me ? (
              <div className="bg-white border rounded-xl p-4 space-y-3">
                <div className="text-sm text-gray-600">อีเมล: {me.email}</div>
                <div className="text-sm text-gray-600">ชื่อ: {me.name}</div>
                <div className="text-sm text-gray-600">บทบาท: {me.role}</div>
                <button onClick={logout} className="px-3 py-2 rounded bg-gray-900 text-white">ออกจากระบบ</button>
              </div>
            ) : (
              <div className="bg-white border rounded-xl p-4">
                <div className="flex gap-2 mb-3">
                  <button onClick={()=>setAuthView("login")} className={`px-3 py-2 border rounded ${authView==='login'?'bg-gray-900 text-white':''}`}>เข้าสู่ระบบ</button>
                  <button onClick={()=>setAuthView("register")} className={`px-3 py-2 border rounded ${authView==='register'?'bg-gray-900 text-white':''}`}>สมัครสมาชิก</button>
                </div>
                <div className="grid gap-2">
                  {authView==='register' && (
                    <input value={formAuth.name} onChange={e=>setFormAuth({...formAuth, name:e.target.value})} placeholder="ชื่อ" className="px-3 py-2 border rounded" />
                  )}
                  <input value={formAuth.email} onChange={e=>setFormAuth({...formAuth, email:e.target.value})} placeholder="อีเมล" className="px-3 py-2 border rounded" />
                  <input type="password" value={formAuth.password} onChange={e=>setFormAuth({...formAuth, password:e.target.value})} placeholder="รหัสผ่าน" className="px-3 py-2 border rounded" />
                </div>
                <div className="mt-3">
                  {authView==='login' ? (
                    <button onClick={login} className="px-3 py-2 rounded bg-gray-900 text-white">เข้าสู่ระบบ</button>
                  ) : (
                    <button onClick={register} className="px-3 py-2 rounded bg-gray-900 text-white">สมัครสมาชิก</button>
                  )}
                  <div className="mt-2 text-xs text-gray-500">แอดมินทดสอบ: admin@example.com / admin</div>
                </div>
              </div>
            )}
          </section>
        )}
      </main>

      <footer className="py-8 text-center text-xs text-gray-500">© DemoShop • ตัวอย่าง 8 ระบบหลัก • React + Tailwind • ไม่มีแบ็กเอนด์</footer>
    </div>
  );
}
