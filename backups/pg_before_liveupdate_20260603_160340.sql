--
-- PostgreSQL database dump
--

\restrict Rm53j0XQeKf8G817LiKb5tawJCvOtVk3EbF8iynQy693XNvz12BV52kE7UC7JDo

-- Dumped from database version 16.13
-- Dumped by pg_dump version 16.13

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: app_meta; Type: TABLE; Schema: public; Owner: issuetracker
--

CREATE TABLE public.app_meta (
    key text NOT NULL,
    value jsonb NOT NULL
);


ALTER TABLE public.app_meta OWNER TO issuetracker;

--
-- Name: issues; Type: TABLE; Schema: public; Owner: issuetracker
--

CREATE TABLE public.issues (
    pk bigint NOT NULL,
    tab text NOT NULL,
    id integer NOT NULL,
    part text DEFAULT ''::text,
    priority text DEFAULT ''::text,
    status text DEFAULT ''::text,
    issue_en text DEFAULT ''::text,
    issue_th text DEFAULT ''::text,
    issue_la text DEFAULT ''::text,
    start_date text DEFAULT ''::text,
    end_date text DEFAULT ''::text,
    done_date text DEFAULT ''::text,
    dev_by text DEFAULT ''::text,
    fixed_by text DEFAULT ''::text,
    remark text DEFAULT ''::text,
    images jsonb DEFAULT '[]'::jsonb NOT NULL
);


ALTER TABLE public.issues OWNER TO issuetracker;

--
-- Name: issues_pk_seq; Type: SEQUENCE; Schema: public; Owner: issuetracker
--

CREATE SEQUENCE public.issues_pk_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.issues_pk_seq OWNER TO issuetracker;

--
-- Name: issues_pk_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: issuetracker
--

ALTER SEQUENCE public.issues_pk_seq OWNED BY public.issues.pk;


--
-- Name: tabs; Type: TABLE; Schema: public; Owner: issuetracker
--

CREATE TABLE public.tabs (
    name text NOT NULL,
    "position" integer DEFAULT 0 NOT NULL,
    parts jsonb DEFAULT '[]'::jsonb NOT NULL
);


ALTER TABLE public.tabs OWNER TO issuetracker;

--
-- Name: users; Type: TABLE; Schema: public; Owner: issuetracker
--

CREATE TABLE public.users (
    id integer NOT NULL,
    name text NOT NULL,
    email text,
    role text DEFAULT 'viewer'::text,
    password text DEFAULT ''::text,
    tabs jsonb DEFAULT '{}'::jsonb NOT NULL
);


ALTER TABLE public.users OWNER TO issuetracker;

--
-- Name: users_id_seq; Type: SEQUENCE; Schema: public; Owner: issuetracker
--

CREATE SEQUENCE public.users_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.users_id_seq OWNER TO issuetracker;

--
-- Name: users_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: issuetracker
--

ALTER SEQUENCE public.users_id_seq OWNED BY public.users.id;


--
-- Name: issues pk; Type: DEFAULT; Schema: public; Owner: issuetracker
--

ALTER TABLE ONLY public.issues ALTER COLUMN pk SET DEFAULT nextval('public.issues_pk_seq'::regclass);


--
-- Name: users id; Type: DEFAULT; Schema: public; Owner: issuetracker
--

ALTER TABLE ONLY public.users ALTER COLUMN id SET DEFAULT nextval('public.users_id_seq'::regclass);


--
-- Data for Name: app_meta; Type: TABLE DATA; Schema: public; Owner: issuetracker
--

COPY public.app_meta (key, value) FROM stdin;
adminCreds	{"password": "12345678", "username": "admin"}
statuses	["PENDING", "IN PROGRESS", "DONE", "CANCELLED"]
priorities	["Urgent", "Normal", "Low"]
\.


--
-- Data for Name: issues; Type: TABLE DATA; Schema: public; Owner: issuetracker
--

COPY public.issues (pk, tab, id, part, priority, status, issue_en, issue_th, issue_la, start_date, end_date, done_date, dev_by, fixed_by, remark, images) FROM stdin;
1	Supply Chain	1	PR PO	Urgent	DONE	New POs are expiring, and stores cannot receive goods.	PO ใหม่หมดอายุ สาขารับสินค้าไม่ได้	PO ໃໝ່ໝົດອາຍຸ ສາຂາຮັບສິນຄ້າບໍ່ໄດ້	2026-03-31	2026-04-01	2026-04-01		Ex-LOD		[]
2	Supply Chain	2	PR PO	Urgent	DONE	Packsize in PR/PO has been reset to 1, causing ordering issues and supplier confusion.	Packsize ใน PR/PO ถูกรีเซ็ตเป็น 1 ทำให้สั่งสินค้าไม่ได้	Packsize ໃນ PR/PO ຖືກ reset ເປັນ 1 ເຮັດໃຫ້ສັ່ງສິນຄ້າບໍ່ໄດ້	2026-03-31	2026-04-03	2026-04-03		Ex-LOD	Odoo Done. But Mis Must be update data from Moq to Stock unit flag	[]
3	Supply Chain	3	PR PO	Normal	DONE	Unable to import PR. No support since 11 AM until end of working day.	Import PR ไม่ได้ ไม่มีคน support ตั้งแต่ 11 โมง	Import PR ບໍ່ໄດ້ ບໍ່ມີຄົນ support ຕັ້ງແຕ່ 11 ໂມງ	2026-04-01	2026-04-01	2026-04-01		MI		[]
4	Supply Chain	4	PR PO	Urgent	DONE	Supply chain team does not have proper access, cannot view stores or create PR/PO.	สิทธิ์ Supply Chain ไม่ครบ มองไม่เห็นสาขา เปิด PR-PO ไม่ได้	ສິດ Supply Chain ບໍ່ຄົບ ມອງບໍ່ເຫັນສາຂາ ເປີດ PR-PO ບໍ່ໄດ້	2026-03-31	2026-04-01	2026-04-01		HIPPE		[]
5	Supply Chain	5	SALE ORDER	Urgent	DONE	SO created but items are missing or not visible in the pick list.	เปิด SO แล้ว แต่ใน Pick list แสดงไม่ครบ หรือไม่ขึ้นเลย	ເປີດ SO ແລ້ວ ແຕ່ໃນ Pick list ສະແດງບໍ່ຄົບ ຫຼື ບໍ່ຂຶ້ນເລີຍ	2026-03-30				Ex-LOD	ຕ້ອງໄດ້ປ້ອນຈຳນວນໃສ່ຈຶ່ງຂຶ້ນຢູ່ໜ້າ PDA\nDAOXANG COMMENT : Rephenishment type DIRECT In Picking list Can not Show.	[]
6	Supply Chain	6	SALE ORDER	Urgent	DONE	Unable to check stock in the system.	ตรวจสอบ stock ในระบบไม่ได้	ກວດສອບ stock ໃນລະບົບບໍ່ໄດ້	2026-03-30	2026-04-01	2026-04-01		YAI		[]
7	Supply Chain	7	PR PO	Urgent	DONE	D2S process: stores cannot search PO (Bplus), causing delivery delays.	Process D2S สาขาค้นหา PO ไม่ได้ รับสินค้าล่าช้า	Process D2S ສາຂາຄົ້ນຫາ PO ບໍ່ໄດ້ ຮັບສິນຄ້າຊ້າ	2026-03-30	2026-04-01	2026-04-01		YAI		[]
8	Supply Chain	8	SALE ORDER	Normal	PENDING	Cannot deliver to Vangxaiy (DC LGP) warehouse due to setup issues and unclear process.	ไม่สามารถส่งสินค้าไป Vangxaiy เพราะคลังตั้งค่าไม่เสร็จ	ສົ່ງສິນຄ້າໄປ Vangxaiy (DC LGP) ບໍ່ໄດ້ ເພາະສາງຕັ້ງຄ່າບໍ່ຈົບ	2026-05-04	2026-06-01			Ex-LOD	This will be change in the new company structure\n\nThis is non-production.	[]
9	Supply Chain	11	PR PO	Urgent	DONE	JOAH product process is still unclear from MIS/Odoo.	เครื่อง JOAH ยังไม่มี process ชัดเจนจาก MIS/Odoo	ເຄື່ອງ JOAH ຍັງບໍ່ມີ process ຊັດເຈນຈາກ MIS/Odoo	2026-03-31	2026-04-02	2026-04-02		YAI	MR Yai Said Spc Create Po For Receive	[]
10	Supply Chain	12	PR PO	Urgent	DONE	PO approval/signature is missing, affecting payment process.	PO ยังไม่มีลายเซ็น ทำให้จ่ายเงินไม่ได้	PO ຍັງບໍ່ມີລາຍເຊັນ ເຮັດໃຫ້ຈ່າຍເງິນບໍ່ໄດ້ - ລາຍເຊັນອອນລາຍຂອງ SPC	2026-03-31	2026-04-27	2026-04-27		ALEX	ปาตุรับเรื่อง มื้อนี้ตอนแลง Update ให้ 27/04	[]
11	Supply Chain	13	SALE ORDER	Urgent	CANCELLED	Stock location mismatch (WA vs Pick), causing visibility issues.	Stock อยู่ WA แต่เครื่องถูกย้ายไป Pick ทำให้สางไม่เห็น SO	Stock ຢູ່ WA ແຕ່ສາງບໍ່ເຫັນ SO	2026-02-12				Ex-LOD	ປັນຫາດີຊີ	[]
12	Supply Chain	15	ALL	Urgent	DONE	System frequently freezes during the day.	ระบบค้างบ่อยระหว่างวัน	ລະບົບຄ້າງເລື້ອຍຕອນກາງວັນ	2026-03-30				Ex-LOD		[]
13	Supply Chain	16	SALE ORDER	Normal	DONE	SO prices are wrong.	ราคาใน SO ผิด	ລາຄາໃນ SO ຜິດ	2026-03-02				ALEX	SPC Testing for 27/04 is done.	[]
14	Supply Chain	17	PR PO	Normal	IN PROGRESS	Cannot print multiple PO/PR at once.	ไม่สามารถปริ้น PO/PR หลายเอกสารในครั้งเดียวได้	ບໍ່ສາມາດປຣິ້ນ PO/PR ຫຼາຍເອກະສານໃນຄັ້ງດຽວໄດ້	2026-03-31	2026-06-15			ALEX	PATOU ຕິດຕາມ	[]
15	Supply Chain	18	SALE ORDER	Urgent	DONE	SO not showing when assigning full pick.	SO ไม่โชว์ในหน้ากด Assign fully qty Pick	SO ບໍ່ສະແດງໃນໜ້າ Assign fully qty Pick	2026-04-02				Ex-LOD		[]
16	Supply Chain	19	PR PO	Urgent	DONE	Cannot approve PO.	Approve PO ไม่ได้	Approve PO ບໍ່ໄດ້	2026-04-02				Ex-LOD		[]
17	Supply Chain	20	TRANSFER DC	Urgent	DONE	Pending deliveries — no one confirmed the process to move goods to stores.	มีรายการค้างส่งจากสาง เพราะไม่มีผู้คอนเฟิมขั้นตอนการส่งสินค้า	ມີລາຍການຄ້າງສົ່ງ ເພາະບໍ່ມີຜູ້ confirm ຂັ້ນຕອນສົ່ງສິນຄ້າ	2026-04-02				Ex-LOD		[]
18	Supply Chain	21	PR PO	Urgent	DONE	Cannot approve PR.	Approve PR ไม่ได้	Approve PR ບໍ່ໄດ້	2026-04-02				Ex-LOD		[]
19	Supply Chain	23	SALE ORDER	Urgent	DONE	SO orders cannot be received by stores. Using RO requires manual cost input per store.	Order ที่เปิดผ่าน SO สาขาไม่สามารถรับของได้ ต้องเปิด RO ทีละสาขา	Order ຜ່ານ SO ສາຂາຮັບຂອງບໍ່ໄດ້ ຕ້ອງເປີດ RO ທີລະສາຂາ	2026-04-03				Ex-LOD	SPC Testing for 27/04 is done.	[]
20	Supply Chain	24	PR PO	Urgent	DONE	Developer ໃຊ້ stock_unit_flag ແທນ min_order_pcs	Developer ໃຊ້ stock_unit_flag ແທນ min_order_pcs	Developer ໃຊ້ stock_unit_flag ແທນ min_order_pcs	2026-04-02				PATOU	ຖ້າເປັນການ Import data, function auto min_order_pcs ບໍ່ສາມາດນຳໃຊ້ໄດ້	["img_1775441914876_d90ll6rpkrb.png"]
21	Supply Chain	25	PR PO	Urgent	DONE	PR / PO Import ບໍ່ໄດ້	PR / PO Import ບໍ່ໄດ້	PR / PO Import ບໍ່ໄດ້	2026-04-01	2026-04-02	2026-04-02		Hippie		[]
22	Supply Chain	26	RO	Urgent	Pending	Cost in RO must be read-only and cannot be edited by users.	ต้นทุนใน RO ต้องเป็นแบบอ่านอย่างเดียว และผู้ใช้ไม่สามารถแก้ไขได้	Cost ຢູ່ RO ຕ້ອງເປັນ Readonly ແລະ ຜູ້ໃຊ້ບໍ່ສາມາດແກ້ໄຂໄດ້	2026-04-04	2026-04-06			Chirag		[]
23	Supply Chain	27	RO	Urgent	DONE	Add an 'Update PO Cost' button to update PO cost according to the Vendor Pricelist.	เพิ่มปุ่ม 'Update PO Cost' เพื่ออัปเดตต้นทุน PO ตาม Vendor Pricelist	ເພີ່ມປຸ່ມ 'Update PO Cost' ເພື່ອອັບເດດຕົ້ນທຶນ PO ຕາມ Vendor Pricelist	2026-08-04	2026-08-04	2026-08-04		XAIY	Waiting Update to Production\nPATOU ຕິດຕາມ	[]
24	Supply Chain	28	Delivery	Urgent	DONE	Branch cannot receive goods via Delivery Note — needs to support Import RO to allow branch receiving.	สาขาไม่สามารถรับสินค้าผ่าน Delivery Note ได้ — ต้องรองรับ Import RO เพื่อให้สาขาสามารถรับสินค้าได้	ສາຂາບໍ່ສາມາດຮັບເຄື່ອງຜ່ານ Delivery Note ໄດ້ — ຕ້ອງຮອງຮັບ Import RO ເພື່ອໃຫ້ສາຂາສາມາດຮັບເຄື່ອງໄດ້	2026-08-04	2026-08-04	2026-08-04		Chirag	Testing	[]
25	Supply Chain	29	CONSIGNMENT	Urgent	IN PROGRESS	Consignment products sold through POS are not yet recorded in AP.	ສິນຄ້າທີ່ເປັນ Consignment ຂາຍຜ່ານ POS ຍັງບໍ່ລົງ AP	Consignment products sold through POS are not yet listed in AP	2026-04-23	2026-06-12			PATOU		[]
26	Supply Chain	32	PR PO	Urgent	DONE	PR ช่องใส่ทุน มีทดสนิยมเพียง 2 digit ทำให้หารทุนาเปิด PR แล้วมีส่วนต่าง (แต่ PO มี 6 digit)	PR ช่องใส่ทุน มีทดสนิยมเพียง 2 digit ทำให้หารทุนาเปิด PR แล้วมีส่วนต่าง (แต่ PO มี 6 digit)	PR ໃນ Column ຕົ້ນທືນ ມີທົດສະນິຍົມ 2 Digit ເຮັດໃຫ້ການຫານຕົ້ນທືນເວລາເປີດ PR ທີ່ມີທົດສະນິຍົມຫຼາຍກວ່າ 2 ຈຸດເຮັດໃຫ້ມີສ່ວນຕ່າງ. ສະນັ້ນສຳຫຼັບການຄຳນວນເຮົາໃຊ້ເປັນ 6 Digit ແລະ ການສະແດງແມ່ນໃຊ້ເປັນ 2 Digit	2026-04-27	2026-05-14	2026-05-14		PATOU	Yai Confirm Done	[]
27	Supply Chain	34	PR PO	Urgent	DONE	Direct to store ການຕັ້ງໜີ້ຍັງບໍ່ຖືກຕາມ Flow ຂອງບັນຊີ LGP ----> AP to Vendor Jmart ----> AP to LGP	Direct to store ການຕັ້ງໜີ້ຍັງບໍ່ຖືກຕາມ Flow ຂອງບັນຊີ\nLGP ----> AP to Vendor\nJmart ----> AP to LGP	Direct to store, the debit is not correct according to the LGP account flow ----> AP to Vendor Jmart ----> AP to LGP	2026-04-27	2026-05-07	2026-05-07		Chirag	Testing\nMi/FN confirm	[]
28	Supply Chain	36	PR PO	Urgent	DONE	Remark no display in PO template		ຂໍ້ມູນ Remark ບໍ່ສະແດງໃນໃບ PO	2026-04-29	2026-05-07	2026-05-07		ALEX	PATOU ຕິດຕາມ	[]
29	Supply Chain	38	CONSIGNMENT	Urgent	DONE	When retrieving store sales data, the system does not pull the GP% and GP AMT columns for consignment products. As a result, we cannot summarize or determine the consignment percentage.		ການດຶງຍອດຂາຍໜ້າຮ້ານ ສິນຄ້າທີ່ເປັນ Consignment Column GP% and GP AMT ລະບົບບໍ່ດຶງມາ ເຮັດໃຫ້ບໍ່ສາມາດສະຫຼຸບໄດ້ວ່າເປັນ Consignment ຈັກ %	2026-05-13	2026-05-18	2026-05-18		Chirag	Yai Confirm Done	[]
30	Supply Chain	39	CONSIGNMENT	Urgent	DONE	Please add a Trade Team filter (Credit, Consignment, Cash) in Order Line > Trade Team because currently we cannot retrieve sales data by specific types such as Credit, Consignment, or Cash directly from the system. We have to pull all data first and then filter it manually in Excel.		ຊ່ວຍເພີ່ມ Filter Trade Team (Credit, Consignment, Cash) in Order line > Trade Team ເນື່ອງຈາກດຶງຂໍ້ມູນຍອດຂາຍສະເພາະສິນຄ້າ ຕາມ Type: Credit, Consignment, Cash ຍັງບໍ່ໄດ້ ຕ້ອງໄດ້ດຶງທັງໝົດຈຶ່ງມາເຮັດ Filter ຢູ່ Excel	2026-05-13	2026-05-18	2026-05-18		Chirag	Yai Confirm Done	[]
31	Supply Chain	40	PR PO	Urgent	PENDING	The Landed Cost function should allow selection from a dropdown list, for example: First shipping provider – Currency: USD Second shipping provider – Currency: THB Third shipping provider – Currency: LAK		Function Landed Cost ໃຫ້ສາມາດເລືອກເປັນ Dropdown list ເຊັ່ນ: 1. ຂົນສົ່ງຜູ້ທີ່ໜຶ່ງ ສະກຸນເງິນ US 2. ຂົນສົ່ງຜູ້ທີ່ສອງ ສະກຸນເງິນ THB 3. ຂົນສົ່ງຜູ້ທີ່ສາມ ສະກຸນເງິນ LAK	2026-05-22	2026-06-15			Chirag	Can be done but required in detail testing for Decimal places	["img_1779412902439_x8pgxmvbkd9.jpg"]
32	Supply Chain	42	PR PO	Urgent	PENDING	For PO Direct to Store, when Dao Xang approves the PO, the signature appears on the PO document. However, on the branch side where it is processed as an RO, the signature is not displayed.		PO Direct to Store ເວລາດາວຊ້າງ Approve ມີລາຍເຊັນແລ້ວໃບ PO ແຕ່ເບື້ຶງສາຂາທີ່ເປັນ RO ລາຍເຊັນບໍ່ຂື້ນ	2026-05-22	2026-06-05			CHIRAG		[]
33	Supply Chain	43	PR PO	Urgent	PENDING	When creating a Request Order, after SPC selects the Pricelist, the system does not pull the cost price automatically.		When making a Request Order, when SPC selects Pricelist, the system does not retrieve the original price.	2026-05-26	2026-06-12					[]
48	Store	14	Store Receive	Low	CANCELLED	Branch partial receipt is not working. { Same as point number 13}	การรับสินค้าบางส่วนของสาขายังไม่สามารถทำได้	ສາຂາຮັບສິນຄ້າກໍລະນີຮັບເປັນບາງສ່ວນ (ປັດຈຸບັນບໍ່ໄດ້)					Chirag		[]
62	Store	30	POS	Normal	DONE	Report markdown: Add start_date and end_date		Report markdown: ເພີ່ມ start_date and end_date ແລະ Print excel	2026-05-04	2026-05-05	2026-05-05		ALEX	ຍັງ test	["img_1777889588229_fgydqx4owyg.jpeg"]
34	Supply Chain	44	PR PO	Urgent	PENDING	- The POS receipt numbers are being duplicated extensively. What is happening?\nOur system should not allow duplicate document numbers; they should be unique. However, we are now seeing duplicate numbers   across multiple document types, including Receipt Numbers, ROs, POs, and SOs. We are not sure whether other document types are also affected.\nPlease investigate this issue urgently and identify the root cause.		POS ເລກທີ່ບິນ Receipt Number ຊ້ຳກັນຫຼາຍຂະໜາດ ເກີດຫຍັງຂື້ນລະບົບເຮົາຄືສາມາດມີ Duplicate ເລກດຽວກັນໄດ້ມັນຄວນຈະເປັນ unique ເລກທີ່ເອກະສານຕອນນີ້ຊ້ຳກັນບໍ່ວ່າຈະເປັນ (RO, PO, SO, Receipt Number ຍັງບໍ່ຮູ້ວ່າມີຕົວອື່ນອີກບໍ່)	2026-06-01	2026-06-09					["img_1780285884077_kwuz44hm05.jpeg"]
35	Store	1	INVENTORY	Urgent	DONE	ການເຮັດ RTC ຍັງເຮັດບໍ່ໄດ້ ຍັງຕິດ Lot	ການເຮັດ RTC ຍັງເຮັດບໍ່ໄດ້ ຍັງຕິດ Lot	ການເຮັດ RTC ຍັງເຮັດບໍ່ໄດ້ ຍັງຕິດ Lot	2026-04-06	2026-04-06	2026-04-06		Chirag	Config Operation type	["img_1775441024887_p5oklb60t1p.jpeg", "img_1775441024908_0dwa3z4vi06b.jpeg"]
36	Store	2	INVENTORY	Urgent	DONE	Markdown ບໍ່ໄດ້ — ບໍ່ມີ Onhand	Markdown ບໍ່ໄດ້ — ບໍ່ມີ Onhand	Markdown ບໍ່ໄດ້ — ບໍ່ມີ Onhand	2026-04-02	2026-04-03	2026-04-03		PIPO, PATOU	On Hand -1.00 Unit · wrong location_id	["img_1775442110173_d1t2zfjwbha.png", "img_1775442110461_3l97f4z6ygu.png"]
37	Store	3	POS	Urgent	DONE	Barcode scan triggers page navigation	ສະແກນ POS ແລ້ວ navigate ໄປໜ້າອື່ນ	ສະແກນ POS ແລ້ວ navigate ໄປໜ້າອື່ນ	2026-04-01	2026-04-03	2026-04-03		PATOU	ຕ້ອງກວດເບິ່ງ Cursor ໃນ computer ວ່າຢູ່ໃນໜ້າ POS ແລ້ວ ຫຼື ຍັງ	[]
38	Store	4	INVENTORY	Urgent	PENDING	ສາຂາບໍ່ສາມາດຮັບເຄື່ອງໄດ້	ສາຂາບໍ່ສາມາດຮັບເຄື່ອງໄດ້	ສາຂາບໍ່ສາມາດຮັບເຄື່ອງໄດ້	2026-04-01	2026-04-06			Chirag		[]
39	Store	5	INVENTORY	Urgent	DONE	Clear Markdown after Go-Live ( Draft and Cancelled Cleared, Done Markdown cannot be cleared)	Clear Markdown ກ່ອນ Go-Live	Clear Markdown ກ່ອນ Go-Live	2026-04-02	2026-04-06	2026-04-06		Chirag		["img_1775442124045_lgzaaiqm28.png"]
40	Store	6	INVENTORY	Urgent	DONE	Can not PO Check-in (Validation + Access Error)	Can not PO Check-in (Validation + Access Error)	Can not PO Check-in (Validation + Access Error)	2026-04-02	2026-04-06	2026-04-06		Chirag		["img_1775441861887_rgrxsa0ipe8.png"]
41	Store	7	POS	Urgent	DONE	Generate QR ໄດ້ ແຕ່ກົດຈ່າຍບໍ່ໄດ້ → Fixed ✓	Generate QR ໄດ້ ແຕ່ກົດຈ່າຍບໍ່ໄດ້ → Fixed ✓	Generate QR ໄດ້ ແຕ່ກົດຈ່າຍບໍ່ໄດ້ → Fixed ✓	2026-04-01	2026-04-02	2026-04-02		PATOU	parameter - terminal: ປ່ຽນຈາກ Company name to Company short name (ເປັນນຳຊື່ຍາວເກີນໄປ)	["img_1775441840785_0lzbck7a57zl.png"]
42	Store	8	POS	Urgent	DONE	Schedule Action — Validate Stock Picking POS	Schedule Action — Validate Stock Picking POS	Schedule Action — Validate Stock Picking POS	2026-04-01	2026-04-02	2026-04-02		PATOU	ແກ້ໄຂບັນຫາ POS: Payment ຊ້າ ແລະ Close session ຊ້າ	[]
43	Store	9	INVENTORY	Urgent	DONE	ທຳລາຍສິນຄ້າໝົດອາຍຸ ຍັງເຮັດບໍ່ໄດ້	ທຳລາຍສິນຄ້າໝົດອາຍຸ ຍັງເຮັດບໍ່ໄດ້	ທຳລາຍສິນຄ້າໝົດອາຍຸ ຍັງເຮັດບໍ່ໄດ້	2026-04-06	2026-04-06	2026-04-06		PATOU		[]
44	Store	10	POS	Normal	DONE	After a POS session is closed, when opening a new session the system must reset to zero — it should not carry over the cash balance from the previous session to the payment/change screen, as this causes confusion and leads staff to accidentally confirm incorrect amounts	หลังจากปิดกะ POS เสร็จแล้ว เมื่อเปิดกะใหม่ระบบต้องรีเซ็ตเป็นศูนย์ — ไม่ควรนำยอดเงินจากกะก่อนหน้ามาแสดงในหน้ารับเงิน/ทอนเงิน เพราะทำให้พนักงานสับสนและกดยืนยันรับเงินโดยไม่ตั้งใจ	ຫຼັງຈາກ POS ປິດກະສຳເລັດແລ້ວ ເວລາເປີດກະໃໝ່ລະບົບຕ້ອງ Set Zero ບໍ່ໃຫ້ເອົາຍອດຂອງກະກ່ອນໜ້າມາສະແດງໃນໜ້າຮັບເງິນທອນ ເຮັດໃຫ້ພະນັກງານສັບສົນແລະຫຼົງກົດຮັບໄປເລີຍ	2026-04-09	2026-05-12	2026-05-12		XAIY	ທົດລອງກັບ ອ້າຍໃຫຍ່ Done	[]
45	Store	11	POS	Urgent	DONE	Many branches (Jmart, Nexus, I-Fur) are still selling products through POS systems, especially the Joah Talad Lao branch.	ยอดขายหน้าร้าน POS ไม่ตัดสต็อกในหลายสาขา (Jmart, Nexus, I-Fur)	ໜ້າຮ້ານຂາຍສິນຄ້າຜ່ານ POS ລະບົບບໍ່ຕັດສະຕ໊ອກຍັງຫຼາຍສາຂາ (Jmart, Nexus, I-Fur) ໂດຍສະເພາະສາຂາ Joah Talad lao	2026-05-18	2026-05-24	2026-05-24		Chirag		["img_1778724211743_lgimejf96i8.jpg"]
46	Store	12	Store Receive	Urgent	DONE	When branches receive goods directly from suppliers (Direct to Store) and click PO Check-in, the system shows an error: 'Access to unauthorized or invalid companies.'	เมื่อสาขารับสินค้าโดยตรงจากซัพพลายเออร์ (Direct to Store) และกด PO Check-in ระบบแสดงข้อผิดพลาด: 'Access to unauthorized or invalid companies.'	ສາຂາຮັບສິນຄ້າຈາກຜູ້ສະໜອງໜ້າຮ້ານ (Direct to store) ກົດ PO Check in ລະບົບ Error (Access to unauthorized or invalid companies.)					Chirag		[]
47	Store	13	Store Receive	Urgent	DONE	In cases of partial receipt, the system should create a backorder and auto-map GRN, but currently this is not working.	ในกรณีรับสินค้าบางส่วน ระบบควรสร้าง Backorder และ Auto-map GRN แต่ปัจจุบันยังไม่ทำงาน	ສາຂາຮັບສິນຄ້າກໍລະນີຮັບເປັນບາງສ່ວນ ລະບົບຈະສ້າງ Back order ໃຫ້ ແລະ ຈະ Auto mapping GRN (ປັດຈຸບັນບໍ່ໄດ້)	2026-05-18	2026-05-19	2026-05-19		Chirag	Testing Done	[]
49	Store	15	Store Adjust	Urgent	DONE	Branches are unable to adjust stock due to issues related to Lot / Serial numbers. [ Configuration, already done and tested in KKM PSN}	สาขาไม่สามารถปรับยอดสต็อกได้ เนื่องจากปัญหาที่เกี่ยวข้องกับ Lot / Serial	ສາຂາປັບປຸງຍອດສະຕ໊ອກຍັງບໍ່ໄດ້ຕິດເລື່ອງ Lot / Serial ສິນຄ້າ					Chirag		[]
50	Store	16	Markdown	Urgent	DONE	Branches cannot apply markdown pricing due to issues related to Lot / Serial numbers. [ Configuration, already done and tested in KKM PSN}	สาขาไม่สามารถปรับลดราคา Markdown ได้ เนื่องจากปัญหาที่เกี่ยวข้องกับ Lot / Serial	ສາຂາປັບຫຼຸດລາຄາເພື່ອເຮັດ Markdown ຍັງບໍ່ໄດ້ຕິດເລື່ອງ Lot / Serial ສິນຄ້າ					Chirag		[]
51	Store	17	Write Off	Urgent	DONE	Branches cannot process product write-off (damage/destruction) due to issues related to Lot / Serial numbers.	สาขาไม่สามารถตัดทำลายสินค้าได้ เนื่องจากปัญหาที่เกี่ยวข้องกับ Lot / Serial	ສາຂາເຮັດຕັດທຳລາຍຍັງບໍ່ໄດ້ຕິດເລື່ອງ Lot / Serial ສິນຄ້າ					PATOU	Merge to production git branch and update	[]
52	Store	18	INVENTORY	Urgent	On going	For PO in Direct to Store format, the sequence number is incorrect; the system generates it as RO for branches.	สำหรับ PO ในรูปแบบ Direct to Store หมายเลข Sequence ไม่ถูกต้อง ระบบสร้างเป็น RO ให้สาขาแทน	PO ທີ່ເປັນ Direct to store format ເລກ Seq ບໍ່ຖືກ ລະບົບສ້າງເປັນ RO ໃຫ້ສາຂາ ແລະ ເວລາສາຂາຮັບເຄື່ອງແລ້ວບໍ່ມາອັບເດດ PO	2026-05-18	2026-05-20			Chirag		[]
53	Store	19	POS	Normal	CANCELLED	In cases where the server or internet has issues, Odoo v18 cannot support offline sales. [ [This implementation is Customised as per Online Sync hence this functionality will not work properly]	ในกรณีที่เซิร์ฟเวอร์หรืออินเทอร์เน็ตมีปัญหา Odoo v18 ไม่สามารถขายแบบ Offline ได้	ກໍລະນີ Server ຫຼື Internet ມີບັນຫາ ລະບົບ Odoo v18 ບໍ່ສາມາດຂາຍແບບ Offline					Chirag		[]
54	Store	20	POS	Urgent	DONE	When the cashier forgot to print the opening cash register receipt, they cannot reprint it. and close session receipt	เมื่อแคชเชียร์ลืมพิมพ์ใบรับเงินเปิดลิ้นชัก ไม่สามารถพิมพ์ซ้ำได้	ເປີດ Register ແລ້ວ ລືມພິມໃບບິນຮັບເງິນທອນ ບໍ່ສາມາດ Re-print ໄດ້ ແລະ ໃບປິດກະ	2026-05-04	2026-05-12	2026-05-12		XAIY	ທົດລອງກັບ ອ້າຍໃຫຍ່ Done	[]
55	Store	21	POS	Low	CANCELLED	When searching by phone number, member ID is not found for some customers, even though they confirm they have registered and only remember the last 4 digits.	เมื่อค้นหาด้วยเบอร์โทรศัพท์ ไม่พบรหัสสมาชิกของลูกค้าบางราย แม้ว่าพวกเขายืนยันว่าเคยลงทะเบียนแล้ว และจำได้เฉพาะ 4 หลักสุดท้าย	ກໍລະນີຄົ້ນຫາລະຫັດສະມາຊິກຜ່ານເບີໂທລະສັບ ບໍ່ພົບຂໍ້ມູນ (ບາງລາຍ) ແຕ່ລູກຄ້າຢືນຢັນວ່າເຄີຍລົງທະບຽນແລ້ວ ແລະ ຈື່ສະເພາະ 4 ຕົວເລກທາງທ້າຍ							[]
56	Store	23	POS	Normal	IN PROGRESS	Markdown item barcodes scanned on POS are not grouped into a single line, even though they are the same barcode and price.	บาร์โค้ดสินค้า Markdown ที่สแกนที่ POS ไม่ถูกรวมเป็นบรรทัดเดียวกัน แม้จะเป็นบาร์โค้ดและราคาเดียวกัน	Markdown product barcodes scanned on POS sales pages are not included in the same line, even if they are the same bar, the same price	2026-04-20	2026-06-05			Chirag	Test 05/05/26 Done ໃນໂລໂຄ Mr Chirag	[]
57	Store	24	Markdown	Urgent	IN PROGRESS	When performing Markdown/Adjust stock, the system does not pull the current On Hand quantity.	เมื่อทำ Markdown/Adjust Stock ระบบไม่ดึงจำนวนสินค้าคงเหลือ (On Hand) ปัจจุบัน	ເວລາເຮັດ Markdown ລະບົບບໍ່ດຶງ stock on hand ມາສະແດງ	2026-04-20	2026-06-05			PATOU Chirag	PATOU: Adjust Done\nChirag: Markdown	[]
58	Store	25	Markdown	Urgent	IN PROGRESS	When performing Markdown/Adjust stock, the system does not pull the Store Price List — it pulls the Master Price instead.	เมื่อทำ Markdown/Adjust Stock ระบบไม่ดึง Price List ของสาขา แต่ดึง Price Master แทน	When adjusting stock, the system does not pull the branch's cost.	2026-04-20	2026-06-12			PATOU Chirag	PATOU: Adjust Done  \nChirag: Markdown	[]
59	Store	26	Point x2	Urgent	DONE	Currently the system gives double points (x2) when purchasing through POS, which is incorrect.	ปัจจุบันระบบให้แต้มสะสมคูณ 2 เมื่อซื้อผ่าน POS ซึ่งไม่ถูกต้อง	ປັດຈຸບັນລະບົບໃຫ້ແຕ້ມເວລາຊື້ຜ່ານ POS ຄູນ 2 ເຊີ່ງບໍ່ຖືກຕ້ອງ	2026-04-20	2026-04-21	2026-04-21		Chirag		[]
60	Store	27	POS	Urgent	IN PROGRESS	For markdown items, when scanning on the POS screen but not yet validated:\nCase: After scanning, if the customer decides not to purchase or the staff only checks the price, the system immediately reserves the quantity even though the transaction has not been completed.		Markdown products when scanned at the POS but not yet clicked Validate. Case: The key is pressed and the customer does not take it, the staff scans the price and checks. The system will reserve the quantity even though the order has not yet been completed.	2026-05-04	2026-06-05			Chirag	Test 05/05/26 Done ໃນໂລໂຄ Mr Chirag	[]
61	Store	28	POS	Urgent	IN PROGRESS	Create new Menu for Import history point		Create Menu Import history point. Score update from Migration is not yet possible because the system cannot add scores to History. The development team will create an Add line button on the History page.	2026-05-04	2026-06-12			PATOU		[]
63	Store	31	POS	Urgent	DONE	Report Promotion		ບົດລາຍງານ Promotion	2026-05-04	2026-05-15	2026-05-15		XAIY	ເເເກ້ໄຂຂໍ້ມູນຕື່ມ\nFirst Requirement done and now added a new requirement	["img_1777889831870_li6ievjvff.jpeg"]
64	Store	32	POS	Urgent	DONE	Customer in POS filter by is_customer, is_member		The customer page in POS should only show is_customer, is_member	2026-05-04	2026-05-20	2026-05-20		ALEX	ຍັງ test with Alex	[]
65	Store	33	POS	Urgent	IN PROGRESS	Markdown products cannot be sold — an “Error: The order is empty” appears. They can only be sold when combined with normal products.		ສິນຄ້າ Markdown ບໍ່ສາມາດຂາຍສະເພາະແຕ່ໂຕມັນເອງ, ຕ້ອງຂາຍກັບສິນຄ້າອື່ນຈຶ່ງສາມາດຂາຍໄດ້ ຂຶ້ນເອີເຣີ “Error: The order is empty”	2026-05-04	2026-06-05			Chirag	Test 05/05/26 ຍັງບໍ່ສຳເລັດ	["img_1777886870920_97kfdi9x1mf.jpeg"]
66	Store	34	POS	Urgent	CANCELLED	The branch sales for May 2 and May 3, 2026 did not sync to the backend, so the sales figures cannot be viewed. The issue is caused by the POS sales receipt Sequence Number not being generated. This kind of issue has already occurred 3 times since the system went live. Please help investigate in detail whether it is related to the configuration or another cause, and why it keeps happening repeatedly		ຍອດຂາຍຂອງສາຂາບໍ່ເຂົ້າ Backend ຂອງວັນທີ່ 2 ແລະ ວັນທີ່ 3 ເດືອນ 05 ປີ 2026 ສະນັ້ນຈະບໍ່ສາມາດເບີ່ງຍອດຂາຍໄດ້ ເຊີ່ງບັນຫາແມ່ນເກີດຈາກ ເລກ Sequence No. ບິນຂາຍຂອງ POS ບໍ່ Generate Case ແບບນີ້ນັບແຕ່ຂື້ນລະບົບມາເກີດຂື້ນແລ້ວ 3 ຄັ້ງ	2026-05-04	2026-05-20			MIS	Removing Browser cache option \nif any issue happens then  Odoo team will export the json file from the Browser and import in the backend	["img_1777887320090_bjb3kdj422j.jpeg"]
67	Store	35	POS	Urgent	DONE	When performing a stock adjustment, the system does not pull and display the on-hand quantity.		ເວລາເຮັດ Adjust stock ລະບົບບໍ່ດຶງ on hand ມາສະແດງ	2026-05-04	2026-05-20	2026-05-20		PATOU		[]
68	Store	36	POS	Urgent	IN PROGRESS	When performing a markdown, the system does not pull the Store price list (Sell price); instead, it pulls the Price Master, which is incorrect.		When doing Markdown, the system does not pull the Price list Store (Sell price). The system pulls the Price master instead (incorrect).	2026-05-04	2026-06-05			Chirag		[]
69	Store	39	POS	Urgent	IN PROGRESS	When selling markdown products, the receipt shows the change amount as Credit and the cash amount becomes negative.		ຂາຍສິນຄ້າ Markdown ບີນອອກມາ ບ່ອນເງິນທອນອອກເປັນ Credit ແລະ ເງິນເປັນຕິດລົບ (ປົກະຕິຕ້ອງເປັນ Change)	2026-05-01	2026-06-05			Chirag		["img_1778722762986_feufgx38cfw.jpeg"]
70	Store	40	REPORT	Urgent	PENDING	The report for shortage and over-received goods is still not available.		ລາຍງານຮັບສິນຄ້າຂາດ-ຮັບສິນຄ້າເກີນ ຍັງບໍ່ມີ	2026-05-15	2026-06-09			CHIRAG		[]
71	Store	41	POS	Urgent	PENDING	At present, for JMART, NEXUS, JOAH, and NOBRAND, the QR payment slip is not popping up on the POS screen. Staff have to use a scanner to scan the reference number from the customer’s phone manually.		JMART, NEXUS, JOAH, NOBRAND ປັດຈຸບັນການຊຳລະດ້ວຍສະແກນຈ່າຍ QR ໜ້າ POS ບິນບໍ່ເດັ້ງ ພະນັກງານຕ້ອງໄດ້ໃຊ້ເຄື່ອງສະແກນເອົາຕົວເລກ Refer ຢູ່ກັບໂທລະສັບລູກຄ້າ	2026-05-20	2026-06-01			CHIRAG	Required One Device for testing after stores are closed where we needs to do actual payment	[]
72	Store	42	POS	Urgent	DONE	Add the loyalty points (Royalty Point) from Odoo 15 and Bplus into the history records of Odoo 18.		ເພີ່ມຄະແນນສະສົມ (Royalty Point) ຂອງໂອດູ 15 ແລະ Bplus ເຂົ້າໃນ History ຂອງ odoo 18	2026-05-25	2026-06-01	2026-06-01				[]
73	Store	43	POS	Urgent	PENDING	Products with 6-digit barcodes cannot generate price labels, and the system is unable to process sales for them.		ບາໂຄດສິນຄ້າທີ່ເປັນ 6 ຕົວເລກ ລະບົບບໍ່ສາມາດເຮັດປ້າຍລາຄາ ແລະ ບໍ່ສາມາດຂາຍໄດ້	2026-05-27	2026-06-03			ALEX		["img_1779852989782_wasqd97r3ia.jpeg"]
74	Store	44	POS	Urgent	PENDING	The Goods Receipt Note (GRN) should include a status field on the receiving page, such as: Waiting, Ready, and Done, so that the receiving team can clearly identify the current status — waiting, ready to receive, or receiving completed. (DC, Stores)		Goods Receipt (GRN) must add Status to the Goods Receipt page such as: Waiting, Ready, Done so that the receiving team can know what status it is: Waiting, Ready to receive, Completed (DC, Stores)	2026-05-28	2026-06-05			ALEX		[]
75	Store	45	POS	Urgent	PENDING	Add a "Print Barcode without Price" menu in Odoo V18, as some products do not have a barcode and require barcode labels to be printed without displaying the product price.		ເພີ່ມເມນູ Print Barcode without Price ໃນລະບົບ Odoo V18 ເນື່ອງຈາກບາງສິນຄ້າບໍ່ມີ Barcode ຈຳເປັນຕ້ອງໄດ້ພີມ	2026-06-01	2026-06-03			CHIRAG	Update the menu to print a report	["img_1780282897824_xkwhzo0whwo.jpg", "img_1780282897838_pn43s3339t.jpg"]
76	DC (WMS)	1	PICKING	Urgent	DONE	Some picking lists show a lot/serial number warning during validation.	บางรายการหยิบสินค้าแสดงคำเตือนเกี่ยวกับหมายเลข lot/serial ระหว่างการตรวจสอบ	ລາຍການຫຍິບສິນຄ້າບາງລາຍການສະແດງຄຳເຕືອນກ່ຽວກັບໝາຍເລກ lot/serial ໃນລະຫວ່າງການກວດສອບ	2026-04-03				Ex-LOD		[]
77	DC (WMS)	2	PICKING	Urgent	DONE	Some picking lists do not match the actual picked products.	บางรายการหยิบสินค้าไม่ตรงกับสินค้าที่หยิบจริง	ລາຍການຫຍິບສິນຄ້າບາງລາຍການບໍ່ກົງກັບສິນຄ້າທີ່ຫຍິບຕົວຈິງ	2026-04-03				Ex-LOD		[]
96	DC (WMS)	21	PICKING	Urgent	DONE	User can not do "Put in pck"	ผู้ใช้ไม่สามารถกด "Put in Pack" ได้	ຜູ້ໃຊ້ບໍ່ສາມາດກົດ "Put in Pack" ໄດ້	2026-04-21				Bundith	because stock negative so that why user can not do put in pack	[]
78	DC (WMS)	3	PICKING	Urgent	DONE	Some picking lists have no product lines.	บางรายการหยิบสินค้าไม่มีรายการสินค้า	ລາຍການຫຍິບສິນຄ້າບາງລາຍການບໍ່ມີລາຍການສິນຄ້າ	2026-04-03				Ex-LOD	ບາງຄັ້ງກະເປັນ ບາງຄັ້ງກະບໍ່ເປັນ	[]
79	DC (WMS)	4	PACK	Urgent	DONE	Some picking lists are not yet packed, but the status is already shown as 'Packed'.	บางรายการหยิบสินค้ายังไม่ได้แพ็ค แต่สถานะแสดงว่า 'Packed' แล้ว	ລາຍການຫຍິບສິນຄ້າບາງລາຍການຍັງບໍ່ທັນຖືກຫຸ້ມຫໍ່ ແຕ່ສະຖານະສະແດງວ່າ 'Packed' ແລ້ວ	2026-04-03				Ex-LOD		[]
80	DC (WMS)	5	PICKING	Urgent	DONE	Some picking lists are not assigned to any box.	บางรายการหยิบสินค้าไม่ได้ถูกกำหนดให้กับกล่องใดๆ	ລາຍການຫຍິບສິນຄ້າບາງລາຍການບໍ່ໄດ້ຖືກກຳນົດໃຫ້ກັບກ່ອງໃດໆ	2026-04-03				Ex-LOD		[]
81	DC (WMS)	6	PACK	Urgent	DONE	Some packs are not yet validated, but the status is already 'Done'.	บางแพ็คยังไม่ได้รับการตรวจสอบ แต่สถานะแสดงว่า 'Done' แล้ว	ການຫຸ້ມຫໍ່ບາງລາຍການຍັງບໍ່ທັນໄດ້ຮັບການກວດສອບ ແຕ່ສະຖານະສະແດງວ່າ 'Done' ແລ້ວ	2026-04-03				Ex-LOD		[]
82	DC (WMS)	7	SHIP	Urgent	DONE	Unable to scan boxes onto the truck; however, when checking, the box status is already 'Loaded'.	ไม่สามารถสแกนกล่องขึ้นรถบรรทุกได้ แต่เมื่อตรวจสอบแล้ว สถานะกล่องแสดงว่า 'Loaded' แล้ว	ບໍ່ສາມາດສະແກນກ່ອງຂຶ້ນລົດໄດ້ ແຕ່ເມື່ອກວດສອບ ສະຖານະກ່ອງສະແດງວ່າ 'Loaded' ແລ້ວ	2026-04-03				Ex-LOD		[]
83	DC (WMS)	8	PICKING	Urgent	DONE	The system still allows scanning of picking lists during the shipping process — it should be blocked.	ระบบยังคงอนุญาตให้สแกนรายการหยิบสินค้าระหว่างกระบวนการจัดส่ง — ควรถูกบล็อก	ລະບົບຍັງອະນຸຍາດໃຫ້ສະແກນລາຍການຫຍິບສິນຄ້າໃນລະຫວ່າງຂະບວນການຈັດສົ່ງ — ຄວນຖືກລ໋ອກ	2026-04-03				Ex-LOD		[]
84	DC (WMS)	9	SHIP	Urgent	DONE	After clicking 'Validate', the system status does not update.	หลังจากคลิก 'Validate' สถานะระบบไม่อัปเดต	ຫຼັງຈາກກົດ 'Validate' ສະຖານະລະບົບບໍ່ອັບເດດ	2026-04-03				Ex-LOD		[]
85	DC (WMS)	10	SHIP	Urgent	CANCELLED	The invoice process is complicated, and it is unclear whether the printed invoice matches the actual loaded items. DC suggests improving the invoice printing process to make it easier and ensure invoices reflect the actual delivered items to customers or stores.	กระบวนการออกใบแจ้งหนี้มีความซับซ้อน และไม่ชัดเจนว่าใบแจ้งหนี้ที่พิมพ์ตรงกับสินค้าที่ขนจริงหรือไม่ DC แนะนำให้ปรับปรุงกระบวนการพิมพ์ใบแจ้งหนี้ให้ง่ายขึ้น และให้ใบแจ้งหนี้สะท้อนสินค้าที่ส่งมอบจริงแก่ลูกค้าหรือร้านค้า	ຂະບວນການອອກໃບເກັບເງິນມີຄວາມຊັບຊ້ອນ ແລະ ບໍ່ຊັດເຈນວ່າໃບເກັບເງິນທີ່ພິມຕົງກັບສິນຄ້າທີ່ໂຫຼດຕົວຈິງຫຼືບໍ່. DC ສະເໜີໃຫ້ປັບປຸງຂະບວນການພິມໃບເກັບເງິນໃຫ້ງ່າຍຂຶ້ນ ແລະ ໃຫ້ໃບເກັບເງິນສະທ້ອນສິນຄ້າທີ່ສົ່ງຕົວຈິງໃຫ້ລູກຄ້າຫຼືຮ້ານຄ້າ	2026-04-03				Ex-LOD		[]
86	DC (WMS)	11	Wave	Urgent	CANCELLED	If any SO/RO in a batch has no item quantity, the entire wave process cannot be completed. DC suggests that orders without items should simply be excluded from the wave, instead of blocking the whole batch.	หาก SO/RO ใดในชุดงานไม่มีจำนวนสินค้า กระบวนการ wave ทั้งหมดจะไม่สามารถดำเนินการได้ DC แนะนำว่าออเดอร์ที่ไม่มีสินค้าควรถูกยกเว้นจาก wave แทนที่จะบล็อกทั้งชุดงาน	ຖ້າ SO/RO ໃດໜຶ່ງໃນຊຸດງານບໍ່ມີຈຳນວນສິນຄ້າ ຂະບວນການ wave ທັງໝົດຈະບໍ່ສາມາດດຳເນີນການໄດ້. DC ສະເໜີໃຫ້ຄຳສັ່ງທີ່ບໍ່ມີສິນຄ້າຄວນຖືກຍົກເວັ້ນຈາກ wave ແທນທີ່ຈະລ໋ອກທັງຊຸດ	2026-04-03				Ex-LOD		[]
87	DC (WMS)	12	RECEIVE	Urgent	DONE	7 POs cannot receive partial (partial receiving is not possible; when clicking 'Validate', the system automatically processes it as full receipt).	7 ใบสั่งซื้อไม่สามารถรับสินค้าบางส่วนได้ (เมื่อคลิก 'Validate' ระบบจะประมวลผลเป็นการรับสินค้าครบถ้วนโดยอัตโนมัติ)	7 ໃບສັ່ງຊື້ບໍ່ສາມາດຮັບສິນຄ້າບາງສ່ວນໄດ້ (ເມື່ອກົດ 'Validate' ລະບົບຈະດຳເນີນການເປັນການຮັບສິນຄ້າຄົບຖ້ວນໂດຍອັດຕະໂນມັດ)	2026-04-03				Ex-LOD		[]
97	DC (WMS)	22	ADJUSTMENT	Urgent	DONE	Can not add lot	ไม่สามารถเพิ่ม Lot ได้	ບໍ່ສາມາດເພີ່ມ Lot ໄດ້	2026-04-22	2026-04-23	2026-04-23		Alex	ສາເຫດທີ່ເລືອກ Lot ບໍ່ໄດ້ເພາະວ່າ Lot ບໍ່ຂຶ້ນກັບ Company	[]
88	DC (WMS)	13	SHIP	Urgent	CANCELLED	Truck Not Available Due to Store Receiving Issue: The truck is not available for further use because the store is unable to complete the receiving process in the system. Truck status remains occupied/not released, causing delays in logistics operations.	รถบรรทุกไม่พร้อมใช้งานเนื่องจากปัญหาการรับสินค้าที่ร้าน: รถบรรทุกไม่สามารถใช้งานต่อได้เนื่องจากร้านค้าไม่สามารถดำเนินการรับสินค้าในระบบได้ สถานะรถยังคงครอบครองอยู่/ไม่ได้รับการปล่อย ทำให้เกิดความล่าช้าในการดำเนินงานด้านโลจิสติกส์	ລົດບໍ່ພ້ອມໃຊ້ງານຍ້ອນບັນຫາການຮັບສິນຄ້າທີ່ຮ້ານ: ລົດບໍ່ສາມາດໃຊ້ງານຕໍ່ໄດ້ຍ້ອນຮ້ານຄ້າບໍ່ສາມາດດຳເນີນການຮັບສິນຄ້າໃນລະບົບໄດ້. ສະຖານະລົດຍັງຄົງຖືກໃຊ້ງານ/ບໍ່ໄດ້ຮັບການປ່ອຍ ສ່ງຜົນໃຫ້ເກີດຄວາມລ່າຊ້າໃນການດຳເນີນງານດ້ານລໂຈສຕິກ	2026-04-03				Ex-LOD		[]
89	DC (WMS)	14	SHIP	Urgent	DONE	Unable to Print Delivery Truck After Seal Validation: After validating the truck with a seal, the process is not completed in the back-end system. Users are unable to print the Delivery Truck document.	ไม่สามารถพิมพ์เอกสารรถส่งสินค้าหลังจากตรวจสอบซีล: หลังจากตรวจสอบรถด้วยซีลแล้ว กระบวนการไม่สำเร็จในระบบหลังบ้าน ผู้ใช้ไม่สามารถพิมพ์เอกสารรถส่งสินค้าได้	ບໍ່ສາມາດພິມເອກະສານລົດສົ່ງສິນຄ້າຫຼັງຈາກກວດສອບຊີລ: ຫຼັງຈາກກວດສອບລົດດ້ວຍຊີລແລ້ວ ຂະບວນການບໍ່ສຳເລັດໃນລະບົບ back-end. ຜູ້ໃຊ້ບໍ່ສາມາດພິມເອກະສານລົດສົ່ງສິນຄ້າໄດ້	2026-04-03				Ex-LOD		[]
90	DC (WMS)	15	Delivery	Urgent	CANCELLED	Difficulty in Printing Invoice: Invoices can only be printed after the truck is closed. If one truck has deliveries for multiple stores, the system requires printing separate invoices for each store. This process is not convenient for operations.	ความยากในการพิมพ์ใบแจ้งหนี้: ใบแจ้งหนี้สามารถพิมพ์ได้หลังจากปิดรถเท่านั้น หากรถหนึ่งคันมีการส่งสินค้าให้หลายร้านค้า ระบบต้องพิมพ์ใบแจ้งหนี้แยกต่างหากสำหรับแต่ละร้าน กระบวนการนี้ไม่สะดวกสำหรับการดำเนินงาน	ຄວາມຍາກໃນການພິມໃບເກັບເງິນ: ໃບເກັບເງິນສາມາດພິມໄດ້ຫຼັງຈາກປິດລົດເທົ່ານັ້ນ. ຖ້າລົດໜຶ່ງຄັນມີການສົ່ງສິນຄ້າໃຫ້ຫຼາຍຮ້ານຄ້າ ລະບົບຕ້ອງພິມໃບເກັບເງິນແຍກຕ່າງຫາກສຳລັບແຕ່ລະຮ້ານ. ຂະບວນການນີ້ບໍ່ສະດວກສຳລັບການດຳເນີນງານ	2026-04-03				Ex-LOD		[]
91	DC (WMS)	16	PICKING	Urgent	CANCELLED	Warehouse does not allow negative stock for all operations.	คลังสินค้าไม่อนุญาตให้มีสต็อกติดลบสำหรับทุกการดำเนินงาน	ສາງບໍ່ອະນຸຍາດໃຫ້ສະຕ໋ອກຕິດລົບສຳລັບທຸກການດຳເນີນງານ	2026-04-03				Ex-LOD		[]
92	DC (WMS)	17	RECEIVE	Urgent	DONE	When printing the GRN, if a single PO number is associated with multiple vendors, the system does not clearly distinguish between them, leading to user confusion	เมื่อพิมพ์ GRN หาก PO หนึ่งใบมีผู้ขายหลายราย ระบบไม่สามารถแยกแยะได้อย่างชัดเจน ทำให้ผู้ใช้สับสน	ເວລາພິມ GRN ຖ້າ PO ໜຶ່ງໃບມີຜູ້ສະໜອງຫຼາຍລາຍ ລະບົບບໍ່ສາມາດແຍກຄວາມແຕກຕ່າງໄດ້ຢ່າງຊັດເຈນ ເຮັດໃຫ້ຜູ້ໃຊ້ສັບສົນ	2026-04-20	2026-04-20	2026-04-20		Bundith		[]
93	DC (WMS)	18	WAVE ORDER	Urgent	DONE	Orders that have been pending for more than 3 days have not been deleted, causing the stock to remain reserved and preventing items from being picked	คำสั่งซื้อที่ค้างอยู่เกิน 3 วันยังไม่ถูกลบ ทำให้สต็อกยังคงถูกจองและไม่สามารถหยิบสินค้าได้	ຄຳສັ່ງຊື້ທີ່ຄ້າງໄວ້ເກີນ 3 ວັນ ຍັງບໍ່ໄດ້ຖືກລຶບ ເຮັດໃຫ້ສ຺ຕ໋ອກຍັງຖືກຈອງ ແລະ ບໍ່ສາມາດຫຍິບສິນຄ້າໄດ້	2026-04-20	2026-04-23	2026-04-23		Ex-LOD	waiting 12:00 pm	["img_1776740232832_l3mrh17lhoh.jpeg"]
94	DC (WMS)	19	PICKING	Urgent	DONE	When user click "Put in back" and then popup "Please add Done qty in the bacth picking to create a new pack"	เมื่อผู้ใช้กด "Put in Pack" ระบบแสดง Popup ว่า "Please add Done qty in the batch picking to create a new pack"	ເມື່ອຜູ້ໃຊ້ກົດ "Put in Pack" ລະບົບສະແດງ Popup ວ່າ "Please add Done qty in the batch picking to create a new pack"	2026-04-20	2026-04-20	2026-04-20		Bundith		["img_1776740517312_jvljktmk7q.mp4"]
95	DC (WMS)	20	PACK	Urgent	CANCELLED	Packer has scanned the picking list, and all products are already placed in the box. However, they are unable to proceed with the “Put in Pack” and “Validate” steps	Packer สแกนรายการหยิบสินค้าเรียบร้อยแล้ว และสินค้าทั้งหมดวางในกล่องแล้ว แต่ไม่สามารถดำเนินขั้นตอน "Put in Pack" และ "Validate" ได้	Packer has scanned the packing list and all items have been placed in the box but cannot perform the "Put in Pack" and "Validate" steps.	2026-04-21				Chirag	New process implemented	["img_1776742644452_cs1j3rrp25s.jpeg"]
98	DC (WMS)	23	RTV	Urgent	DONE	The currency is displayed incorrectly when referencing data from the GRN	สกุลเงินแสดงไม่ถูกต้องเมื่ออ้างอิงข้อมูลจาก GRN	ສະກຸນເງິນສະແດງຜິດພາດ ເມື່ອດຶງຂໍ້ມູນຈາກ GRN	2026-04-22				PATOU		[]
99	DC (WMS)	24	ADJUSTMENT	Urgent	CANCELLED	Add Location into print out "Daily stock count report"		ເພີ່ມ location ໃນ print out "Daily stock count report"	2026-04-30				Alex		[]
100	DC (WMS)	25	RECEIVE	Urgent	In Progress	For a GRN with partial receipt, if the remaining goods are not delivered within the same day, the system will Auto-Cancel at midnight (00:00:00).		ສຳລັບ GRN ທີ່ຮັບສິນຄ້າແບບບໍ່ຄົບ (partial receipt) ຖ້າສິນຄ້າທີ່ເຫຼືອບໍ່ໄດ້ຈັດສົ່ງພາຍໃນວັນດຽວກັນ ລະບົບຈະຍົກເລີກອັດຕະໂນມັດໃນເວລາ 00:00:00 (ທ່ຽງຄືນ)	2026-06-02	2026-06-03			Atul		[]
101	DC (WMS)	26	RECEIVE	Urgent	In Progress	If a PO is created but the supplier does not deliver the goods for any reason, and the delivery date is reached without delivery, the system will automatically extend the due date by 7 days. If the goods are still not delivered after that, the system will mark the PO as Auto Expired.		ຖ້າມີການສ້າງ PO ແລ້ວ ແຕ່ຜູ້ສະໜອງບໍ່ໄດ້ສົ່ງສິນຄ້າດ້ວຍເຫດຜົນໃດໆ ແລະເຖິງວັນກຳນົດສົ່ງແລ້ວຍັງບໍ່ມີການສົ່ງ ລະບົບຈະຂະຫຍາຍກຳນົດເວລາອອກໄປອີກ 7 ວັນໂດຍອັດຕະໂນມັດ ແລະຖ້າຫາກຍັງບໍ່ມີການສົ່ງອີກ ລະບົບຈະກຳນົດໃຫ້ PO ເປັນ Auto Expired	2026-06-03	2026-06-05			Chirag		[]
102	DC (WMS)	27	REPORT	Urgent	In Progress	Create a Stock On Hand verification report menu for users.		ສ້າງເມນູລາຍງານກວດສອບ Stock on Hand ສຳລັບຜູ້ໃຊ້ງານ							[]
103	DC (WMS)	28	CONFIGURATION	Urgent	In Progress	Configure the system to not allow negative stock for all operations at DC.		ຕັ້ງຄ່າລະບົບບໍ່ອະນຸຍາດໃຫ້ມີ stock ຕິດລົບ (Negative stock) ສຳລັບທຸກການດຳເນີນງານທີ່ DC					Chirag	After stock count	[]
104	DC (WMS)	29	WAVE ORDER	Urgent	PENDING	Stock count - Pre-count		ການນັບສະຕັອກ ເພີ່ມ Pre-count, ຄ້າຍຄືກັບ Stock count	2026-05-25	2026-06-17					[]
105	DC (WMS)	30	WAVE ORDER	Urgent	PENDING	Stock count must have Count1, Count2, Count3		ແກ້ໄຂໂມດູນ Stock count ໃຫ້ມີ Count1, Count2, Count3	2026-05-25	2026-06-17			PATOU		[]
106	DC (WMS)	31	PICKING	Urgent	IN PROGRESS	Daily warehouse picking rate report compared with the requested quantity.		ລາຍງານການເກັບສິນຄ້າປະຈຳວັນຂອງສາງ ທຽບກັບຈຳນວນທີ່ມີການຂໍ (Picking rate report)	2026-05-08	2026-06-12			Bundith		[]
107	DC (WMS)	32	WAVE ORDER	Urgent	DONE	Why are the document numbers duplicated (SO, RO, PO)? How can the system generate the same running number? The document number should be unique.		ເລກທີ່ເອກະສານຊ້ຳກັນ (SO, RO, PO) ເປັນຫຍັງລະບົບຄືສາມາດ Running ເລກດຽວກັນໄດ້ ມັນຕ້ອງເປັນ unique.	2026-05-22	2026-06-09	2026-06-09		Service	Change config sequence	["img_1779413778402_j7xnm48vjsn.jpeg"]
108	DC (WMS)	33	RTV	Urgent	IN PROGRESS	In the case of FC Return to DC, since the FC is using Odoo v15 while the DC is using Odoo v18, the Odoo team will develop a function to automatically generate Lots during the GR process. This enhancement will help reduce the need to create Lots manually one by one.		ກໍລະນີ FC Return to DC, ແຕ່ FC ໃຊ້ Odoo v.15 ແລະ DC v.18 ສະນັ້ນທີມໂອດູຈະພັດທະນາ Function ສຳລັບການ Gen lot Auto ໃນເບື້ອງຂອງ GR ໃຫ້ ເພື່ອຫຼຸດຜ່ອນການເພີ່ມ Lot ເຂົ້າເທື່ອລະອັນ	2026-05-25	2026-06-03			Atul		[]
109	DC (WMS)	34	ACCOUNT	Normal	DONE	Add So number into Print out "Invoice"			2026-06-01	2026-06-02	2026-06-02		Alex		[]
110	DC (WMS)	35	PICKING	Normal	PENDING	Can not check location in PDA			2026-06-02	2026-06-05			Data team	After update data will not have this case	[]
111	Accounting	1	AP	Urgent	DONE	ຊຳລະ Vendor Bill ບໍ່ໄດ້ — Oops Error	ຊຳລະ Vendor Bill ບໍ່ໄດ້ — Oops Error	ຊຳລະ Vendor Bill ບໍ່ໄດ້ — Oops Error	2026-04-02	2026-04-03	2026-04-03		PATOU		["img_1775441946185_fwba93nqdq.png", "img_1775441946264_zfpl294xqch.png"]
112	Accounting	2	GL	Urgent	DONE	ການລົງບັນຊີ ການຂາຍຂອງ Product Owner ອື່ນ	ການລົງບັນຊີ ການຂາຍຂອງ Product Owner ອື່ນ	ການລົງບັນຊີ ການຂາຍຂອງ Product Owner ອື່ນ	2026-04-01	2026-04-07	2026-04-07		PATOU	Pukham testing	[]
113	Accounting	3	CURRENCY	Urgent	DONE	When the exchange rate is changed, it must be applied to all companies		ເມື່ອອັດຕາແລກປ່ຽນມີການປ່ຽນແປງ, ຕ້ອງຖືກນໍາໃຊ້ກັບທຸກບໍລິສັດ	2026-04-28	2026-04-30	2026-04-30		XAIY		[]
114	Accounting	4	CN & DN	Urgent	DONE	The Credit Note (CN) and Debit Note (DN) process can currently be done only for certain invoices, as the correction is being handled bill by bill. At the moment, the end user does not have a large number of invoices that require CN/DN processing.		ການເຮັດຂະບວນການຫຼຸດໜີ້ ແລະ ເພີ່ມໜີ້ ຍັງເຮັດໄດ້ສະເພາະບາງບິນເຊີ່ງເປັນການແກ້ໄຂແບບ bill by bill, ທາງ End user ຍັງບໍ່ມີບິນຕ້ອງການເຮັດ CN / DN ຈຳນວນຫຼາຍ	2026-05-01	2026-05-31	2026-05-31		MI		[]
115	Accounting	5	AP	Urgent	PENDING	After the DC has completely picked the items and confirmed the delivery, the system should automatically create a draft AP immediately. Currently, the finance team still has to manually create the AP bill themselves.		ຫຼັງຈາກ DC ໄດ້ເກັບສິນຄ້າເປັນທີ່ຮຽບຮ້ອຍ ແລະ confirm delivery ໃຫ້ລະບົບ Auto create draft AR ໃຫ້ເລີຍ ເນື່ອງຈາກປັດຈຸບັນຕ້ອງແມ່ນທາງທິມການເງິນເປັນຜູ້ກົດສ້າງບິນ AR ເອງ	2026-05-28	2026-06-17		Chirag	MI		[]
116	Accounting	6	RTV	Urgent	PENDING	For the Return to Vendor process, the system needs to add additional validation conditions because currently it allows returning a quantity greater than the quantity received in the GRN.		ການເຮັດ Return to Vendor ລະບົບຕ້ອງດັກເງື່ອນໄຂເພີ່ມ ເນື່ອງຈາກປັດຈຸບັນສາມາດ Return Qty ຫຼາຍກວ່າຈຳນວນທີ່ຮັບເຂົ້າຂອງ GRN	2026-05-29	2026-06-09		Chirag	MI		["img_1780064473795_z5soicwz02.jpeg"]
117	Accounting	7	GRN	Urgent	PENDING	The Goods Receipt Note (GRN) Total is being calculated incorrectly because the system is directly pulling the Total amount from the PO.\n\nFor example, if the PO amount is 100,000 LAK but the received goods value is only 90,000 LAK, the GRN still shows 100,000 LAK. In addition, the calculation formula is still incorrect.\n\nFor back orders with unreceived quantities, the Total field is also displaying the PO Total instead of showing only the Total value of the outstanding/unreceived items.		ເອກະສານໃບຮັບສິນຄ້າ ຫຼື GRN Total ດຶງມາບໍ່ຖືກ ເນື່ອງຈາກລະບົບໄປດຶງເອົາ Total ຂອງ PO ມາເລີຍ, ຕົວຢ່າງ PO ເປີດມາ 100,000 ກີບ ແຕ່ເຮົາຮັບສິນຄ້າແຕ່ 90,000 ແຕ່ GRN ພັດໄປດຶງ 100,000 ມາ ແລະ ສູດຄຳນວນຍັງບໍ່ຖືກ. Back order ທີ່ບໍ່ໄດ້ຮັບບ່ອນຍອດ Total ກໍ່ໄປດຶງເອົາ Total PO ມາສະແດງ ແທນທີ່ຕ້ອງເປັນ Total ມູນຄ້າທີ່ບໍ່ໄດ້ມາສະແດງ	2026-05-29	2026-06-09		Chirag	MI		["img_1780064487452_kdrrunleuyc.jpeg", "img_1780064487455_qzymzdh1pbm.jpeg", "img_1780064487456_10yf1ubn04zc.jpeg"]
118	Accounting	8	LANDED COST	Urgent	PENDING	When transportation charges or Landed Costs are entered in the PO, the system generates the AP incorrectly during the Check-in process.		ຄ່າຂົນສົ່ງ ຫຼື Landed Cost ເວລາໃສ່ຢູ່ໜ້າ PO ຕອນເຮັດ Check in ລະບົບລົງ AP ບໍ່ຖືກຕ້ອງ	2026-05-29	2026-06-09		Chirag	MI		["img_1780064499862_emukeg6sj29.jpeg", "img_1780064499864_5x9ijufyqhd.jpeg"]
119	Accounting	9	PO	Urgent	PENDING	For PO transactions with Advance Payment, the accounting team cannot click “Create Bill” because the system shows the error: “missing accountable line.”		PO ທີ່ເປັນ Advance Payment ບັນຊີບໍ່ສາມາດກົດ Create bill ເນື່ອງຈາກລະບົບ Error missing accountable line	2026-05-29	2026-06-09		Chirag	MI		["img_1780064514652_i52q2jwpaa8.jpeg"]
120	Accounting	10	PO	Urgent	PENDING	For PO direct to store, the status is still not Approved, but the branch is able to receive the goods and create the payment bill, which is incorrect. The PO must be in Approved status before the system allows receiving. (Odoo configuration needs to be checked again.)		PO direct to store ສະຖານະຍັງບໍ່ໄດ້ຖືກ Approved ແຕ່ທາງເບື້ອງສາຂາສາມາດຮັບສິນຄ້າໄດ້ ແລະສ້າງບິນຈ່າຍ ເຊີ່ງບໍ່ຖືກຕ້ອງ PO ຕ້ອງຢູ່ໃນສະຖານະທີ່ເປັນ Approved ລະບົບຈຶ່ງຄວນອະຍາດໃຫ້ັຮັບ (Odoo ຕ້ອງກວດ Config ຄືນ)	2026-05-29	2026-06-09		Chirag	MI		["img_1780065204186_hbu07ez2vse.jpeg", "img_1780065204202_84ep7f2fehc.jpg"]
121	Other	1	CONNECTION	Urgent	DONE	Link Odoo v18 → ERP ·  ITHQ	Link Odoo v18 → ERP · ITHQ	Link Odoo v18 → ERP · ITHQ	2026-04-02	2026-04-03	2026-04-03		PATOU Souphanith	ສົ່ງ Store Code ໃຫ້ກັບ ITHQ ແລ້ວ	["img_1775442077394_0v096dunss1k.png"]
122	Other	2	CONNECTION	Urgent	DONE	ດຶງຂໍ້ມູນໄປສະແດງຢູ່ ERP HQ Kolao	ດຶງຂໍ້ມູນໄປສະແດງຢູ່ ERP HQ Kolao	ດຶງຂໍ້ມູນໄປສະແດງຢູ່ ERP HQ Kolao	2026-04-09	2026-04-10	2026-04-10		Mr Noh	ສົ່ງໃຫ້ທາງການເງິນ HQ ກວດແລ້ວ	[]
123	Franchise	1		Urgent	DONE	Revenue sharing 70%/30% between FC and BU	Revenue sharing 70%/30% between FC and BU	Revenue sharing 70%/30% between FC and BU	2026-04-20	2026-04-30	2026-04-30		PATOU	Testing	[]
124	Franchise	2	POS	Urgent	DONE	If the franchise does not transfer cash to the bank from Friday to Monday night, the POS will be locked and cannot process sales	หากแฟรนไชส์ไม่โอนเงินสดเข้าธนาคารตั้งแต่วันศุกร์ถึงคืนวันจันทร์ ระบบ POS จะถูกล็อกและไม่สามารถดำเนินการขายได้	ຖ້າສາຂາ Franchise ບໍ່ໂອນເງິນສົດເຂົ້າທະນາຄານຕັ້ງແຕ່ວັນສຸກຮອດຄືນວັນຈັນ ລະບົບ POS ຈະຖືກລ໋ອກ ແລະ ບໍ່ສາມາດດຳເນີນການຂາຍໄດ້	2026-04-20	2026-04-30	2026-04-30		PATOU	Testing	[]
125	IM	1	PRODUCT MASTER	Urgent	PENDING	Batch Update Price Pricelist cannot select the specific pricelist to update. For example, we want to update the pricelist: “Retail 3 (jmart)”, but it is not available for selection. Also, it is not possible to schedule the price update in advance.		Batch Update Price Pricelist ບໍ່ສາມາດເລືອກ Update Pricelist ທີ່ຕ້ອງການບໍ່ໄດ້ ເຊັນ ຕ້ອງການອັບເດດ Pricelist : Retail 3 (jmart) ບໍ່ມີໃຫ້ເລືອກ ແລະ ບໍ່ສາມາດຕັ້ງເວລາອັບເດດລລວງຫນ້າໄດ້	2026-05-25	2026-06-22			CHIRAG	Inventory -> Product -> Update Price List\n\n\nand when you add all the fields it should be efect from the datetime at you selected time price should be trigger.	["img_1779671823547_pqcb6xfwfrh.png"]
126	IM	2	PRODUCT MASTER	Urgent	PENDING	Batch Update Price Pricelist and Batch Update Price Master do not support scheduling price updates in advance.		Batch Update Price Pricelist ແລະ Batch Update Price Master ບໍ່ສາມາດຕັ້ງເວລາອັບເດດລວງຫນ້າໄດ້	2026-05-25	2026-06-22				Inventory -> Product -> Update Price List\n\n\nand when you add all the fields it should be efect from the datetime at you selected time price should be trigger.	[]
127	IM	3	PRODUCT MASTER	Urgent	DONE	The values defined in each field should follow the Item Master settings configured in one centralized location, such as: Item Status Item Type Buying Status		ຄ່າຕ່າງໆທີ່ກຳນົດໄວ້ໃນແຕ່ລະ Field ໃຫ້ຕາມ Item master ທີ່ໄດ້ກຳນົດໄວ້ຢູ່ບ່ອນດຽວເຊັ່ນ:   - Item Status - Item Type - Buying Status	2026-05-26	2026-06-01	2026-06-01				[]
128	IM	4	PRODUCT MASTER	Urgent	DONE	The values defined in each field should follow the Vendor Master settings configured in one centralized location, such as: PO Currency Credit Term		ຄ່າຕ່າງໆທີ່ກຳນົດໄວ້ໃນແຕ່ລະ Field ໃຫ້ຕາມ Vendor master ທີ່ໄດ້ກຳນົດໄວ້ຢູ່ບ່ອນດຽວເຊັ່ນ: - PO Currency - Credit term	2026-05-26	2026-06-01	2026-06-01				[]
129	IM	5	PRODUCT MASTER	Urgent	PENDING	We would like the Master Data export to include the selling prices for each price list.		ຢາກໃຫ້ export Master data ໃຫ້ມີ ລາຄາຂາຍ ຂອງແຕ່ price list ອອກມາໄດ້	2026-05-28	2026-06-17				Create a new menu for export the price list data as per store name and price lsit we difine in the company config	["img_1779952849291_ndjgqqpff2s.png"]
130	Vending	1	RO	Normal	PENDING	Error step, Vending Request Order (RO) to DC in port http://10.150.1.89:5001/			2026-06-02	2026-06-05					["img_1780386565131_ehktdyh2ng.jpeg"]
\.


--
-- Data for Name: tabs; Type: TABLE DATA; Schema: public; Owner: issuetracker
--

COPY public.tabs (name, "position", parts) FROM stdin;
Supply Chain	0	["PR PO", "SALE ORDER", "GRN", "TRANSFER DC", "ALL", "DATA", "CONSIGNMENT", "RTV_FC"]
Store	1	["POS", "INVENTORY", "CASH", "ALL", "REPORT"]
DC (WMS)	2	["WAVE ORDER", "ASSIGN PICK", "PICKING", "PACK", "SHIP", "DELIVERY", "RECEIVE", "SCRAP/WRITE OFF", "ADJUSTMENT", "RTV", "REPORT", "CONFIGURATION", "ACCOUNT"]
Accounting	3	["AP", "AR", "GL", "COSTING", "ALL", "CURRENCY", "CN & DN", "RTV", "GRN", "LANDED COST", "PO"]
Other	4	["CONNECTION"]
Fresh DC	5	[]
Franchise	6	["POS", "ACCOUNTING"]
IM	7	["PRODUCT MASTER", "VENDOR MASTER"]
Vending	8	["RO"]
\.


--
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: issuetracker
--

COPY public.users (id, name, email, role, password, tabs) FROM stdin;
1	Admin	admin	admin		{"IM": {"read": true, "write": false, "create": false, "delete": false}, "Other": {"read": true, "write": true, "create": true, "delete": true}, "Store": {"read": true, "write": true, "create": true, "delete": true}, "Vending": {"read": true, "write": false, "create": false, "delete": false}, "DC (WMS)": {"read": true, "write": true, "create": true, "delete": true}, "Fresh DC": {"read": true, "write": false, "create": false, "delete": false}, "Franchise": {"read": true, "write": false, "create": false, "delete": false}, "Accounting": {"read": true, "write": true, "create": true, "delete": true}, "Supply Chain": {"read": true, "write": true, "create": true, "delete": true}}
2	Viewer	viewer	viewer		{"IM": {"read": true, "write": false, "create": false, "delete": false}, "Other": {"read": true, "write": false, "create": false, "delete": false}, "Store": {"read": true, "write": false, "create": false, "delete": false}, "Vending": {"read": true, "write": false, "create": false, "delete": false}, "DC (WMS)": {"read": true, "write": false, "create": false, "delete": false}, "Fresh DC": {"read": true, "write": false, "create": false, "delete": false}, "Franchise": {"read": true, "write": false, "create": false, "delete": false}, "Accounting": {"read": true, "write": false, "create": false, "delete": false}, "Supply Chain": {"read": true, "write": false, "create": false, "delete": false}}
3	Supply Chain Tracker	spc_tracker	viewer		{"IM": {"read": true, "write": false, "create": false, "delete": false}, "Other": {"read": false, "write": false, "create": false, "delete": false}, "Store": {"read": false, "write": false, "create": false, "delete": false}, "Vending": {"read": true, "write": false, "create": false, "delete": false}, "DC (WMS)": {"read": false, "write": false, "create": false, "delete": false}, "Fresh DC": {"read": false, "write": false, "create": false, "delete": false}, "Franchise": {"read": true, "write": false, "create": false, "delete": false}, "Accounting": {"read": false, "write": false, "create": false, "delete": false}, "Supply Chain": {"read": true, "write": true, "create": true, "delete": false}}
4	Souphanith	souphanith@kolaogroup.com	editor	12345678	{"IM": {"read": true, "write": true, "create": true, "delete": false}, "Other": {"read": true, "write": true, "create": true, "delete": false}, "Store": {"read": true, "write": true, "create": true, "delete": false}, "Vending": {"read": true, "write": true, "create": true, "delete": false}, "DC (WMS)": {"read": true, "write": true, "create": true, "delete": false}, "Fresh DC": {"read": true, "write": true, "create": true, "delete": false}, "Franchise": {"read": true, "write": true, "create": true, "delete": false}, "Accounting": {"read": true, "write": true, "create": true, "delete": false}, "Supply Chain": {"read": true, "write": true, "create": true, "delete": false}}
\.


--
-- Name: issues_pk_seq; Type: SEQUENCE SET; Schema: public; Owner: issuetracker
--

SELECT pg_catalog.setval('public.issues_pk_seq', 132, true);


--
-- Name: users_id_seq; Type: SEQUENCE SET; Schema: public; Owner: issuetracker
--

SELECT pg_catalog.setval('public.users_id_seq', 4, true);


--
-- Name: app_meta app_meta_pkey; Type: CONSTRAINT; Schema: public; Owner: issuetracker
--

ALTER TABLE ONLY public.app_meta
    ADD CONSTRAINT app_meta_pkey PRIMARY KEY (key);


--
-- Name: issues issues_pkey; Type: CONSTRAINT; Schema: public; Owner: issuetracker
--

ALTER TABLE ONLY public.issues
    ADD CONSTRAINT issues_pkey PRIMARY KEY (pk);


--
-- Name: issues issues_tab_id_key; Type: CONSTRAINT; Schema: public; Owner: issuetracker
--

ALTER TABLE ONLY public.issues
    ADD CONSTRAINT issues_tab_id_key UNIQUE (tab, id);


--
-- Name: tabs tabs_pkey; Type: CONSTRAINT; Schema: public; Owner: issuetracker
--

ALTER TABLE ONLY public.tabs
    ADD CONSTRAINT tabs_pkey PRIMARY KEY (name);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: issuetracker
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: idx_issues_tab; Type: INDEX; Schema: public; Owner: issuetracker
--

CREATE INDEX idx_issues_tab ON public.issues USING btree (tab);


--
-- PostgreSQL database dump complete
--

\unrestrict Rm53j0XQeKf8G817LiKb5tawJCvOtVk3EbF8iynQy693XNvz12BV52kE7UC7JDo

