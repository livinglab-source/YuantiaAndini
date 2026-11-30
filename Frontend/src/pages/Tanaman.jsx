import { useEffect, useState } from "react";
import Navbar from "../components/Navbar";

import { getHistory } from "../services/livlabApi";

// Format label batch tanpa menggandakan awalan "Batch".
function getLabelBatch(item) {
  const raw = item?.nama_batch ?? item?.batch;
  if (raw == null || String(raw).trim() === "") return "-";
  const label = String(raw).trim();
  return /^batch\b/i.test(label) ? label : `Batch ${label}`;
}

// Kode LivLab: 0 = aktif, 1 = tidak aktif.
function getStatusTanaman(value) {
  if (value === 0 || value === "0" || value === "Aktif") return "Aktif";
  if (value === 1 || value === "1" || value === "Tidak Aktif") return "Tidak Aktif";
  return "Tidak Diketahui";
}

// Label fase berdasarkan kode dari ESP32/LivLab.
function getLabelFase(value, fallback = "-") {
  const fase = value == null || value === "" ? fallback : value;
  const labels = {
    "0": "Awal Pindah Tanam",
    "1": "Vegetatif",
    "2": "Menjelang Panen",
  };
  return labels[String(fase)] ?? String(fase);
}

// Validasi tanggal LivLab agar nilai 0 tidak menjadi 01/01/1970.
function normalisasiTanggal(value) {
  if (value == null || value === "" || value === 0 || value === "0") return "";
  let date;
  if (/^\d{8}$/.test(String(value))) {
    const s=String(value);
    const y=Number(s.slice(0,4)), m=Number(s.slice(4,6)), d=Number(s.slice(6,8));
    date=new Date(Date.UTC(y,m-1,d));
    if (date.getUTCFullYear()!==y || date.getUTCMonth()!==m-1 || date.getUTCDate()!==d) return "";
  } else if (typeof value === "number" || /^\d{10,13}$/.test(String(value))) {
    const angka = Number(value);
    date = new Date(angka < 1e12 ? angka * 1000 : angka);
  } else if (/^\d{4}-\d{2}-\d{2}/.test(String(value))) {
    const [tahun, bulan, hari] = String(value).slice(0, 10).split("-").map(Number);
    date = new Date(Date.UTC(tahun, bulan - 1, hari));
    if (date.getUTCFullYear() !== tahun || date.getUTCMonth() !== bulan - 1 || date.getUTCDate() !== hari) return "";
  } else if (/^\d{2}\/\d{2}\/\d{4}$/.test(String(value))) {
    const [hari, bulan, tahun] = String(value).split("/").map(Number);
    date = new Date(Date.UTC(tahun, bulan - 1, hari));
    if (date.getUTCFullYear() !== tahun || date.getUTCMonth() !== bulan - 1 || date.getUTCDate() !== hari) return "";
  } else {
    date = new Date(value);
  }
  if (Number.isNaN(date.getTime()) || date.getUTCFullYear() < 2000) return "";
  return date.toISOString().slice(0, 10);
}

// Tanggal selesai otomatis 40 hari setelah tanggal mulai.
function getTanggalSelesai(tanggalMulai) {
  const tanggal = normalisasiTanggal(tanggalMulai);
  if (!tanggal) return "";
  const date = new Date(`${tanggal}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 40);
  return date.toISOString().slice(0, 10);
}

// Utamakan umur yang memang dikirim ESP32/LivLab.
function getUmurTanaman(item, calculateAge) {
  const value = item.umur;
  if (value !== null && value !== undefined && String(value).trim() !== "") {
    const angka = Number(value);
    if (Number.isFinite(angka) && angka >= 0) return angka;
  }
  return normalisasiTanggal(item.tanggal_masuk_nft)
    ? calculateAge(item.tanggal_masuk_nft)
    : null;
}

// Komunikasi frontend hanya ke FastAPI, tidak langsung ke ESP32.
async function batchRequest(path, options={}) {
  const response=await fetch(`http://127.0.0.1:8000/api/esp32${path}`, {
    ...options, headers:{"Content-Type":"application/json",...(options.headers||{})},
  });
  let data={};
  try {data=await response.json();} catch { /* respons non-JSON */ }
  if (!response.ok) throw new Error(data.detail || `HTTP ${response.status}`);
  return data;
}

function Tanaman() {
  // =====================================================
  // STATE
  // =====================================================

  const [batch, setBatch] = useState("");
  const [tanggalMasuk, setTanggalMasuk] = useState("");

  const [batches, setBatches] = useState([]);

  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("");

  const [editingBatch, setEditingBatch] = useState(null);

  const [currentPage, setCurrentPage] = useState(1);

  const itemsPerPage = 6;


  // =====================================================
  // HITUNG UMUR TANAMAN
  // =====================================================

  const calculateAge = (tanggal) => {
    const normalized = normalisasiTanggal(tanggal);
    if (!normalized) return null;
    const start = new Date(`${normalized}T00:00:00Z`);
    const today = new Date();
    const todayUTC = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
    return Math.max(0, Math.floor((todayUTC - start.getTime()) / 86400000) + 1);
  };


  // =====================================================
  // FASE DAN SETPOINT
  // =====================================================

  const getPhase = (age) => {
    if (age <= 14) {
      return {
        phase: "Fase 1",
        setpoint: 800,
        lower: 700,
        upper: 900,
      };
    }

    if (age <= 28) {
      return {
        phase: "Fase 2",
        setpoint: 1000,
        lower: 900,
        upper: 1100,
      };
    }

    return {
      phase: "Fase 3",
      setpoint: 1100,
      lower: 1000,
      upper: 1200,
    };
  };


  // =====================================================
  // FORMAT TANGGAL
  // =====================================================

  const formatDate = (tanggal) => {
    const normalized = normalisasiTanggal(tanggal);
    if (!normalized) return "-";
    const [tahun, bulan, hari] = normalized.split("-");
    return `${hari}/${bulan}/${tahun}`;
  };


  // =====================================================
  // LOAD DATA
  // =====================================================

  const loadBatches = async () => {
    try {
      const events = await getHistory({ page: 1, pageSize: 1000, sort: "desc" });
      const unique = new Map();
      for (const event of events) {
        const name = event.nama_batch;
        if (name == null || String(name).trim() === "" || String(name) === "0") continue;
        const key = String(name);
        const tanggalValid = normalisasiTanggal(event.tanggal_tanam);
        if (!unique.has(key)) {
          unique.set(key, {
            batch: key,
            tanggal_masuk_nft: tanggalValid,
            umur: event.umur_tanaman ?? null,
            fase: event.fase_pertumbuhan ?? null,
            setpoint: event.setpoint ?? null,
            status: event.status_batch == null ? "-" : String(event.status_batch),
          });
        } else {
          // Jika event terbaru belum punya tanggal, cari tanggal valid
          // dari histori batch yang sama tanpa menimpa status terbaru.
          const existing = unique.get(key);
          if (!existing.tanggal_masuk_nft && tanggalValid) {
            existing.tanggal_masuk_nft = tanggalValid;
          }
          if (existing.umur == null && event.umur_tanaman != null) {
            existing.umur = event.umur_tanaman;
          }
        }
      }
      // Tambahkan konfigurasi ESP32 langsung: terlihat bahkan sebelum telemetri pertama.
      // Histori LivLab tetap ditampilkan, termasuk batch yang sudah selesai.
      try {
        const live = await batchRequest("/status");
        if (live.batch_configured && Number(live.batch_number) > 0) {
          const key=String(live.batch_number);
          const previous=unique.get(key) || {};
          unique.set(key, {
            ...previous, batch:key,
            tanggal_masuk_nft:normalisasiTanggal(live.planting_date) || previous.tanggal_masuk_nft || "",
            umur:live.umur_tanaman ?? previous.umur ?? null,
            fase:live.phase,
            setpoint:live.setpoint,
            status:live.batch_active ? "0" : "1",
            currentESP32:true,
          });
        }
      } catch (e) { console.warn("Status ESP32 belum tersedia:",e.message); }
      setBatches([...unique.values()]);
    } catch (error) {
      console.error("Gagal mengambil data batch LivLab:", error);
      setMessage(`Gagal mengambil data LivLab: ${error.message}`);
      setMessageType("error");
    }
  };


  // =====================================================
  // LOAD SAAT HALAMAN DIBUKA
  // =====================================================

  useEffect(() => {
    loadBatches();
  }, []);


  // =====================================================
  // TAMBAH / SIMPAN
  // =====================================================

  const handleAddBatch = async () => {
    const number=Number(batch);
    if (!Number.isSafeInteger(number) || number < 1 || number > 999999 || !normalisasiTanggal(tanggalMasuk)) {
      setMessage("Isi nomor batch (1–999999) dan tanggal mulai yang valid.");
      setMessageType("error"); return;
    }
    // Fase awal = 0; edit batch mempertahankan fase terakhir jika ada.
    const existing=batches.find((b)=>String(b.batch)===String(editingBatch));
    const fase=editingBatch ? Number(existing?.fase ?? 0) : 0;
    if (!window.confirm(`Konfigurasi Batch ${number} pada ESP32? Dosing akan dihentikan dan harus diaktifkan ulang secara lokal.`)) return;
    setLoading(true);
    try {
      await batchRequest("/batch", {
        method:editingBatch ? "PUT" : "POST",
        body:JSON.stringify({batch:number,tanggal_tanam:tanggalMasuk,fase}),
      });
      setMessage(`Batch ${number} berhasil dikonfigurasi di ESP32. Pompa tetap OFF sampai START lokal.`);
      setMessageType("success");
      setEditingBatch(null);setBatch("");setTanggalMasuk("");
      await loadBatches();
    } catch(e) {setMessage(e.message);setMessageType("error");}
    finally {setLoading(false);}
  };


  // =====================================================
  // EDIT
  // =====================================================

  const handleEdit = (item) => {
    setEditingBatch(
      item.batch
    );

    setBatch(
      item.batch
    );

    setTanggalMasuk(
      item.tanggal_masuk_nft
    );

    setMessage("");
    setMessageType("");

    window.scrollTo({
      top: 70,
      behavior: "smooth",
    });
  };


  // =====================================================
  // BATAL EDIT
  // =====================================================

  const handleCancelEdit = () => {
    setEditingBatch(null);

    setBatch("");

    setTanggalMasuk("");

    setMessage("");

    setMessageType("");
  };


  // =====================================================
  // HAPUS
  // =====================================================

  const handleDelete = async (item) => {
    if (!window.confirm(`Hapus konfigurasi Batch ${item.batch} di ESP32? Dosing akan dihentikan. Histori LivLab tidak terhapus.`)) return;
    setDeleting(true);
    try {
      await batchRequest(`/batch/${encodeURIComponent(item.batch)}`,{method:"DELETE"});
      setMessage(`Konfigurasi Batch ${item.batch} berhasil dihapus dari ESP32. Histori tetap tersimpan di LivLab.`);
      setMessageType("success");
      await loadBatches();
    } catch(e) {setMessage(e.message);setMessageType("error");}
    finally {setDeleting(false);}
  };


  // =====================================================
  // DETAIL
  // =====================================================

  const handleDetail = (item) => {
    const age = getUmurTanaman(item, calculateAge);

    const phaseData =
      getPhase(age ?? 0);

    window.alert(
      `DETAIL TANAMAN\n\n` +
      `Batch: ${getLabelBatch(item)}\n` +
      `Tanggal Tanam: ${formatDate(
        item.tanggal_masuk_nft
      )}\n` +
      `Tanggal Selesai: ${formatDate(getTanggalSelesai(item.tanggal_masuk_nft))}\n` +
      `Umur Tanaman: ${age == null ? "-" : `${age} hari`}\n` +
      `Fase: ${getLabelFase(item.fase, phaseData.phase)}\n` +
      `Setpoint: ${item.setpoint ?? phaseData.setpoint} ppm\n` +
      `Batas TDS: ${phaseData.lower} - ${phaseData.upper} ppm\n` +
      `Status: ${
        getStatusTanaman(item.status)
      }`
    );
  };


  // =====================================================
  // PAGINATION
  // =====================================================

  const totalPages =
    Math.max(
      1,
      Math.ceil(
        batches.length /
          itemsPerPage
      )
    );

  const startIndex =
    (currentPage - 1) *
    itemsPerPage;

  const currentBatches =
    batches.slice(
      startIndex,
      startIndex +
        itemsPerPage
    );


  const goPrevious = () => {
    if (currentPage > 1) {
      setCurrentPage(
        currentPage - 1
      );
    }
  };


  const goNext = () => {
    if (
      currentPage <
      totalPages
    ) {
      setCurrentPage(
        currentPage + 1
      );
    }
  };


  // =====================================================
  // RETURN
  // =====================================================

  return (
    <>
      <Navbar />

      <main className="container">

        {/* =================================================
            TAMBAH BATCH
        ================================================= */}

        <section className="add-section">

          <div className="section-label">
            Tambah Batch
          </div>

          <div className="form-batch">

            {/* NAMA */}

            <div className="input-group">

              <label>
                Batch
              </label>

              <input
                type="number"
                min="1"
                step="1"
                placeholder="1"
                value={batch}
                onChange={(e) =>
                  setBatch(
                    /^\d*$/.test(e.target.value) ? e.target.value : batch
                  )
                }
              />

            </div>


            {/* TANGGAL */}

            <div className="input-group">

              <label>
                Tanggal Mulai
              </label>

              <input
                type="date"
                value={tanggalMasuk}
                onChange={(e) =>
                  setTanggalMasuk(
                    e.target.value
                  )
                }
              />

            </div>


            {/* TANGGAL SELESAI (OTOMATIS) */}

            <div className="input-group">

              <label>
                Tanggal Selesai
              </label>

              <input
                type="date"
                value={getTanggalSelesai(tanggalMasuk)}
                readOnly
              />

            </div>


            {/* TOMBOL */}

            <button
              className={
                editingBatch
                  ? "btn-save"
                  : "btn-add"
              }
              onClick={
                handleAddBatch
              }
              disabled={loading}
            >
              {loading
                ? "Menyimpan..."
                : editingBatch
                ? "Simpan"
                : "Tambah"}
            </button>


            {/* BATAL */}

            {editingBatch && (
              <button
                className="btn-cancel"
                onClick={
                  handleCancelEdit
                }
              >
                Batal
              </button>
            )}

          </div>


          {/* PESAN */}

          {message && (
            <div
              className={
                `message ${
                  messageType ===
                  "success"
                    ? "message-success"
                    : "message-error"
                }`
              }
            >
              {message}
            </div>
          )}

        </section>


        {/* =================================================
            TABLE
        ================================================= */}

        <section className="table-card">

          <div className="table-wrapper">

            <table>

              <thead>

                <tr>

                  <th className="col-no">
                    No
                  </th>

                  <th className="col-batch">
                    Batch
                  </th>

                  <th className="col-date">
                    Tanggal Tanam
                  </th>

                  <th className="col-date">
                    Tanggal Selesai
                  </th>

                  <th className="col-age">
                    Umur
                  </th>

                  <th className="col-phase">
                    Fase
                  </th>

                  <th className="col-setpoint">
                    Setpoint
                  </th>

                  <th className="col-status">
                    Status
                  </th>

                  <th className="col-action">
                    Aksi
                  </th>

                </tr>

              </thead>


              <tbody>

                {batches.length ===
                0 ? (

                  <tr>

                    <td
                      colSpan="9"
                      className="empty-data"
                    >
                      Belum ada data tanaman
                    </td>

                  </tr>

                ) : (

                  currentBatches.map(
                    (item, index) => {

                      const age = getUmurTanaman(item, calculateAge);

                      const phaseData =
                        getPhase(age ?? 0);

                      return (
                        <tr
                          key={
                            `${getLabelBatch(item)}-${index}`
                          }
                        >

                          <td>
                            {
                              startIndex +
                              index +
                              1
                            }
                          </td>


                          <td className="batch-name">
                            {getLabelBatch(item)}
                          </td>


                          <td>
                            {formatDate(
                              item.tanggal_masuk_nft
                            )}
                          </td>


                          <td>
                            {formatDate(getTanggalSelesai(item.tanggal_masuk_nft))}
                          </td>


                          <td>
                            {age == null ? "-" : `${age} hari`}
                          </td>


                          <td>
                            {
                              getLabelFase(item.fase, phaseData.phase)
                            }
                          </td>


                          <td>
                            {
                              item.setpoint ?? phaseData.setpoint
                            }{" "}
                            ppm
                          </td>


                          <td>

                            <span
                              className={`status ${
                                getStatusTanaman(item.status) === "Aktif"
                                  ? "status-active"
                                  : "status-off"
                              }`}
                            >
                              {getStatusTanaman(item.status)}
                            </span>

                          </td>


                          {/* AKSI */}

                          <td>

                            <div className="action-buttons">

                              <button
                                className="btn-edit"
                                onClick={() =>
                                  handleEdit(
                                    item
                                  )
                                }
                              >
                                Edit
                              </button>


                              <button
                                className="btn-delete"
                                onClick={() =>
                                  handleDelete(
                                    item
                                  )
                                }
                                disabled={
                                  deleting
                                }
                              >
                                Hapus
                              </button>


                              <button
                                className="btn-detail"
                                onClick={() =>
                                  handleDetail(
                                    item
                                  )
                                }
                              >
                                Detail
                              </button>

                            </div>

                          </td>

                        </tr>
                      );
                    }
                  )

                )}

              </tbody>

            </table>

          </div>


          {/* =================================================
              PAGINATION
          ================================================= */}

          <div className="pagination">

            <button
              className={
                `page-button previous ${
                  currentPage === 1
                    ? "disabled"
                    : ""
                }`
              }
              onClick={
                goPrevious
              }
              disabled={
                currentPage === 1
              }
            >
              Sebelumnya
            </button>


            <span className="page-number">

              {currentPage}

              <span>
                /
              </span>

              {totalPages}

            </span>


            <button
              className={
                `page-button next ${
                  currentPage ===
                  totalPages
                    ? "disabled"
                    : ""
                }`
              }
              onClick={
                goNext
              }
              disabled={
                currentPage ===
                totalPages
              }
            >
              Selanjutnya
            </button>

          </div>

        </section>

      </main>


      {/* =====================================================
          CSS
      ===================================================== */}

      <style>{`

        * {
          box-sizing: border-box;
        }


        body {
          margin: 0;
          padding: 0;

          font-family:
            "Poppins",
            Arial,
            sans-serif;

          background:
            #dfeae2;
        }


        /* =================================================
           HALAMAN
        ================================================= */

        .container {

          width: 100%;

          min-height: 100vh;

          padding:
            95px 28px 45px;

          background:
            #dfeae2;
        }


        /* =================================================
           FORM SECTION
        ================================================= */

        .add-section {

          width: 100%;

          margin:
            0 0 28px;

          padding: 0;
        }


        .section-label {

          margin:
            0 0 12px 4px;

          color:
            #263b35;

          font-size:
            15px;

          font-weight:
            500;
        }


        .form-batch {

          display: flex;

          align-items:
            flex-end;

          gap:
            10px;

          margin-left: 0;
        }


        /* =================================================
           INPUT
        ================================================= */

        .input-group {

          display: flex;

          flex-direction:
            column;

          gap: 6px;
        }


        .input-group label {

          padding-left:
            8px;

          color:
            #7e8d85;

          font-size:
            12px;
        }


        .input-group input {

          width:
            145px;

          height:
            40px;

          padding:
            0 12px;

          border:
            none;

          outline:
            none;

          border-radius:
            10px;

          background:
            #ffffff;

          color:
            #35413c;

          font-family:
            inherit;

          font-size:
            12px;

          box-shadow:
            0 1px 3px
            rgba(
              0,
              0,
              0,
              0.04
            );
        }


        .input-group input:focus {

          box-shadow:
            0 0 0 2px
            rgba(
              78,
              157,
              103,
              0.18
            );
        }


        /* =================================================
           BUTTON FORM
        ================================================= */

        .btn-add,
        .btn-save,
        .btn-cancel {

          height:
            40px;

          min-width:
            105px;

          padding:
            0 20px;

          border:
            none;

          border-radius:
            10px;

          font-family:
            inherit;

          font-size:
            12px;

          font-weight:
            500;

          cursor:
            pointer;

          transition:
            all 0.2s ease;
        }


        .btn-add {

          background:
            #3e985c;

          color:
            #ffffff;
        }


        .btn-save {

          background:
            #4c9d66;

          color:
            #ffffff;
        }


        .btn-cancel {

          min-width:
            75px;

          background:
            #c4c9c6;

          color:
            #ffffff;
        }


        .btn-add:hover,
        .btn-save:hover {

          background:
            #34834f;

          transform:
            translateY(-1px);
        }


        .btn-cancel:hover {

          background:
            #aeb3b0;
        }


        /* =================================================
           MESSAGE
        ================================================= */

        .message {

          margin:
            9px 0 0 5px;

          font-size:
            12px;
        }


        .message-success {

          color:
            #3f9459;
        }


        .message-error {

          color:
            #df5b5b;
        }


        /* =================================================
           TABLE CARD
        ================================================= */

        .table-card {

          width:
            100%;

          max-width:
            none;

          min-height:
            390px;

          margin:
            0;

          padding:
            18px 18px 24px;

          background:
            #ffffff;

          border-radius:
            22px;

          box-shadow:
            0 4px 8px
            rgba(
              0,
              0,
              0,
              0.15
            );
        }


        /* =================================================
           TABLE WRAPPER
        ================================================= */

        .table-wrapper {

          width:
            100%;

          overflow:
            hidden;

          border:
            1px solid
            #d6d8d7;

          border-radius:
            21px;

          background:
            #ffffff;
        }


        /* =================================================
           TABLE
        ================================================= */

        table {

          width:
            100%;

          border-collapse:
            separate;

          border-spacing:
            0;

          table-layout:
            fixed;

          font-size:
            12px;

          color:
            #3c4541;
        }


        /* =================================================
           HEADER
        ================================================= */

        thead th {

          height:
            42px;

          padding:
            8px 10px;

          background:
            #eeeeed;

          border-bottom:
            1px solid
            #d5d6d5;

          color:
            #303632;

          font-size:
            11px;

          font-weight:
            500;

          text-align:
            center;
        }


        thead th:first-child {
          border-top-left-radius:
            20px;
        }


        thead th:last-child {
          border-top-right-radius:
            20px;
        }


        /* =================================================
           LEBAR KOLOM
        ================================================= */

        .col-no {
          width: 7%;
        }

        .col-batch {
          width: 12%;
        }

        .col-date {
          width: 15%;
        }

        .col-age {
          width: 10%;
        }

        .col-phase {
          width: 11%;
        }

        .col-setpoint {
          width: 12%;
        }

        .col-status {
          width: 9%;
        }

        .col-action {
          width: 24%;
        }


        /* =================================================
           BODY TABLE
        ================================================= */

        tbody td {

          height:
            48px;

          padding:
            8px 10px;

          border-bottom:
            1px solid
            #e0e1e0;

          border-right:
            1px solid
            #e0e1e0;

          color:
            #3e4642;

          font-size:
            11px;

          text-align:
            center;

          white-space:
            nowrap;
        }


        tbody td:last-child {
          border-right:
            none;
        }


        tbody tr:last-child td {
          border-bottom:
            none;
        }


        tbody tr:hover {
          background:
            #fafcfb;
        }


        .batch-name {

          color:
            #29332f;

          font-weight:
            500;
        }


        /* =================================================
           STATUS
        ================================================= */

        .status {
          display: inline-block;
          padding: 7px 14px;
          border-radius: 16px;
          font-size: 11px;
          font-weight: 500;
          text-align: center;
        }

        .status-active {
          background: #3e985c;
          color: #ffffff;
        }

        .status-off {
          background: #d95353;
          color: #d1d5d3;
        }


        /* =================================================
           AKSI
        ================================================= */

        .action-buttons {

          width:
            100%;

          display:
            flex;

          align-items:
            center;

          justify-content:
            center;

          gap:
            8px;
        }


        .action-buttons button {

          width:
            72px;

          height:
            30px;

          padding:
            0;

          border:
            none;

          outline:
            none;

          border-radius:
            16px;

          font-family:
            inherit;

          font-size:
            10px;

          font-weight:
            500;

          color:
            #ffffff;

          cursor:
            pointer;

          transition:
            all 0.2s ease;
        }


        /* EDIT */

        .btn-edit {

          background:
            #4b9b61;
        }


        .btn-edit:hover {

          background:
            #398650;

          transform:
            translateY(-1px);
        }


        /* HAPUS */

        .btn-delete {

          background:
            #aa3e3e;
        }


        .btn-delete:hover {

          background:
            #913333;

          transform:
            translateY(-1px);
        }


        .btn-delete:disabled {

          opacity:
            0.5;

          cursor:
            not-allowed;

          transform:
            none;
        }


        /* DETAIL */

        .btn-detail {

          background:
            #bcbebe;
        }


        .btn-detail:hover {

          background:
            #a7aaa8;

          transform:
            translateY(-1px);
        }


        /* =================================================
           EMPTY
        ================================================= */

        .empty-data {

          height:
            250px;

          color:
            #8a9690;

          font-size:
            12px;

          text-align:
            center;
        }


        /* =================================================
           PAGINATION
        ================================================= */

        .pagination {

          display:
            flex;

          align-items:
            center;

          justify-content:
            center;

          gap:
            10px;

          margin-top:
            15px;
        }


        .page-button {

          height:
            38px;

          min-width:
            105px;

          padding:
            0 18px;

          border:
            none;

          border-radius:
            16px;

          font-family:
            inherit;

          font-size:
            10px;

          font-weight:
            500;

          cursor:
            pointer;

          transition:
            all 0.2s ease;
        }


        .page-button.previous {

          background:
            #acd4b8;

          color:
            #ffffff;
        }


        .page-button.next {

          background:
            #55a871;

          color:
            #ffffff;
        }


        .page-button:hover:not(
          .disabled
        ) {

          transform:
            translateY(-1px);
        }


        .page-button.disabled {

          opacity:
            0.65;

          cursor:
            not-allowed;
        }


        .page-number {

          min-width:
            35px;

          color:
            #303936;

          font-size:
            15px;

          text-align:
            center;
        }


        .page-number span {

          margin:
            0 4px;

          color:
            #555e59;
        }


        /* =================================================
           RESPONSIVE
        ================================================= */

        @media (max-width: 1100px) {

          .container {

            padding-left:
              20px;

            padding-right:
              20px;
          }


          .table-wrapper {

            overflow-x:
              auto;
          }


          table {

            min-width:
              1050px;
          }
        }


        @media (max-width: 700px) {

          .container {

            padding:
              95px 15px 30px;
          }


          .form-batch {

            flex-wrap:
              wrap;
          }


          .table-card {

            padding:
              12px;

            border-radius:
              18px;
          }
        }


        @media (max-width: 500px) {

          .form-batch {

            flex-direction:
              column;

            align-items:
              stretch;
          }


          .input-group input {

            width:
              100%;
          }


          .btn-add,
          .btn-save,
          .btn-cancel {

            width:
              100%;
          }
        }

      `}</style>
    </>
  );
}

export default Tanaman;