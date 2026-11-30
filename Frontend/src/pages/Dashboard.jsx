import { getHistory, getLatest } from "../services/livlabApi";
import { useEffect, useState } from "react";
import Navbar from "../components/Navbar";

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";

// Sama seperti halaman Tanaman: 0 = Aktif, 1 = Tidak Aktif.
const isBatchAktif = (status) =>
  status === 0 || status === "0" || status === "Aktif";

const namaFase = (fase) => {
  const kode = String(fase ?? "").trim();
  if (kode === "0") return "Awal Pindah Tanam";
  if (kode === "1") return "Vegetatif";
  if (kode === "2") return "Menjelang Panen";
  return kode || "-";
};

const hitungUmur = (tanggal) => {
  if (!tanggal) return 0;
  const awal = new Date(tanggal);
  if (Number.isNaN(awal.getTime())) return 0;
  const sekarang = new Date();
  awal.setHours(0, 0, 0, 0);
  sekarang.setHours(0, 0, 0, 0);
  return Math.max(0, Math.floor((sekarang - awal) / 86400000) + 1);
};

const formatTanggal = (tanggal) => {
  if (!tanggal) return "-";
  const date = new Date(tanggal);
  if (Number.isNaN(date.getTime())) return String(tanggal);
  return date.toLocaleDateString("id-ID", {
    day: "2-digit", month: "2-digit", year: "numeric",
  });
};


// Format nilai asli LivLab tanpa mengganti nilai kosong menjadi data dummy.
const nilaiTabel = (value, suffix = "") =>
  value === null || value === undefined || value === ""
    ? "-"
    : `${value}${suffix}`;

const waktuTabel = (value) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleString("id-ID", {
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  });
};

// Kontrak LivLab: 0 = ON, 1 = OFF untuk pompa dan pengaduk.
const statusPerangkat = (value) => {
  if (value === 0 || value === "0") return "ON";
  if (value === 1 || value === "1") return "OFF";
  return value == null || value === "" ? "-" : String(value);
};

const kondisiTabel = (value) => {
  if (value === 1 || value === "1") return "Normal";
  if (value === 0 || value === "0") return "Tidak Normal";
  return nilaiTabel(value);
};

export default function Dashboard() {
  const [latest, setLatest] = useState({});
  const [history, setHistory] = useState([]);
  const [recentEvents, setRecentEvents] = useState([]);
  const [tanamanAktif, setTanamanAktif] = useState(null);

  const [pompaA, setPompaA] = useState(false);
  const [pompaB, setPompaB] = useState(false);
  const [pengaduk, setPengaduk] = useState(false);

  /* =====================================================
     AMBIL DATA DARI BACKEND
  ===================================================== */

  useEffect(() => {
    const fetchData = async () => {
      try {
        // Riwayat yang sama dengan halaman Tanaman, urutan terbaru dahulu.
        const [historyArray, latestData] = await Promise.all([
          getHistory({ page: 1, pageSize: 1000, sort: "desc" }),
          getLatest(),
        ]);
        setLatest(latestData || {});
        setRecentEvents(historyArray.slice(0, 20));

        // Satu data terbaru per batch, lalu ambil hanya batch aktif.
        // Tidak menggunakan batch tidak aktif sebagai fallback.
        const unique = new Map();
        for (const event of historyArray) {
          const name = event.nama_batch;
          if (name == null || String(name).trim() === "" || String(name) === "0") continue;
          const key = String(name);
          if (!unique.has(key)) unique.set(key, event);
        }
        const aktif = [...unique.values()].find((item) => isBatchAktif(item.status_batch));
        setTanamanAktif(aktif || null);

        /* STATUS POMPA A */

        if (latestData?.status_pompa_a != null) {
          setPompaA(
            latestData?.status_pompa_a === 0 || latestData?.status_pompa_a === "0" || latestData?.status_pompa_a === "Aktif"
          );
        }

        /* STATUS POMPA B */

        if (latestData?.status_pompa_b != null) {
          setPompaB(
            latestData?.status_pompa_b === 0 || latestData?.status_pompa_b === "0" || latestData?.status_pompa_b === "Aktif"
          );
        }

        /* STATUS PENGADUK */

        if (latestData?.status_pengaduk != null) {
          setPengaduk(
            latestData?.status_pengaduk === 0 || latestData?.status_pengaduk === "0" || latestData?.status_pengaduk === "Aktif"
          );
        }

        /* =================================================
           DATA GRAFIK
        ================================================= */

        // Batasi titik agar garis mudah dibaca; urutkan dari lama ke terbaru.
        const toChartNumber = (value) =>
          value === null || value === undefined || value === "" || !Number.isFinite(Number(value))
            ? null
            : Number(value);

        const formattedHistory = [...historyArray].slice(0, 60).reverse().map((item) => {
          const rawTime = item.timestamp ?? item.event_timestamp ?? item._time;
          const date = rawTime ? new Date(rawTime) : null;
          const validTime = date && !Number.isNaN(date.getTime());

          return {
            tanggalGrafik: validTime
              ? date.toLocaleDateString("id-ID", { day: "2-digit", month: "short" })
              : "-",
            waktu: validTime
              ? date.toLocaleString("id-ID", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })
              : "-",
            tds: toChartNumber(item.tds_aktual ?? item.tds),
            setpoint: toChartNumber(item.setpoint),
            suhu: toChartNumber(item.suhu_air ?? item.suhu),
            ph: toChartNumber(item.ph_aktual ?? item.ph),
            tinggi_air: toChartNumber(item.tinggi_air),
          };
        });

        // EMA untuk tampilan grafik saja; histori dan data sensor asli tetap utuh.
        // Alpha 0.35 mengikuti tingkat smoothing pada halaman Grafik.
        let previousTds = null;
        const smoothHistory = formattedHistory.map((point) => {
          if (point.tds === null) {
            previousTds = null;
            return { ...point, tds_smooth: null };
          }
          previousTds = previousTds === null
            ? point.tds
            : 0.35 * point.tds + 0.65 * previousTds;
          return { ...point, tds_smooth: Number(previousTds.toFixed(3)) };
        });
        setHistory(smoothHistory);
      } catch (error) {
        console.error(
          "Gagal mengambil data:",
          error
        );
      }
    };

    fetchData();

    const interval = setInterval(
      fetchData,
      5000
    );

    return () => clearInterval(interval);
  }, []);

  /* =====================================================
     TOGGLE POMPA
  ===================================================== */

  const togglePompaA = () => {
    setPompaA((prev) => !prev);
  };

  const togglePompaB = () => {
    setPompaB((prev) => !prev);
  };

  const togglePengaduk = () => {
    setPengaduk((prev) => !prev);
  };

  /* =====================================================
     KONDISI SISTEM
  ===================================================== */

  const kodeSistem = String(latest.kondisi_sistem ?? "").trim();
  const kondisiNormal = kodeSistem === "1" || kodeSistem.toLowerCase() === "normal";
  const kondisiLow = kodeSistem === "0" || kodeSistem.toLowerCase() === "tidak normal";
  const kondisiHigh = false;
  const kondisiSistem = kondisiNormal
    ? "Normal"
    : kondisiLow
    ? "Tidak Normal"
    : "Tidak Diketahui";

  return (
    <div className="dashboard-page">

      {/* =================================================
          NAVBAR
      ================================================= */}

      <Navbar />


      {/* =================================================
          CONTENT
      ================================================= */}

      <main className="dashboard-content">

        {/* =================================================
            BARIS ATAS
        ================================================= */}

        <div className="top-cards">

          {/* TDS */}

          <div className="dashboard-card">

            <div className="card-title">
              TDS Saat Ini
            </div>

            <div className="card-value">
              {latest.tds_aktual ?? 0}

              <span>
                ppm
              </span>
            </div>

            <div className="card-description">
              Konsentrasi nutrisi
            </div>

          </div>


          {/* SETPOINT */}

          <div className="dashboard-card">

            <div className="card-title">
              Setpoint TDS
            </div>

            <div className="card-value">
              {latest.setpoint ?? 0}

              <span>
                ppm
              </span>
            </div>

            <div className="card-description">
              Target nutrisi
            </div>

          </div>


          {/* SUHU */}

          <div className="dashboard-card">

            <div className="card-title">
              Suhu Air
            </div>

            <div className="card-value">
              {latest.suhu_air ?? 0}

              <span>
                °C
              </span>
            </div>

            <div className="card-description">
              Suhu larutan
            </div>

          </div>


          {/* PH */}

          <div className="dashboard-card">

            <div className="card-title">
              Nilai pH
            </div>

            <div className="card-value">
              {latest.ph_aktual ?? 0}
            </div>

            <div className="card-description">
              Kondisi keasaman
            </div>

          </div>


          {/* TINGGI AIR */}

          <div className="dashboard-card">

            <div className="card-title">
              Tinggi Air
            </div>

            <div className="card-value">
              {latest.tinggi_air ?? 0}

              <span>
                cm
              </span>
            </div>

            <div className="card-description">
              Ketinggian air
            </div>

          </div>


          {/* POMPA A */}

          <div className="dashboard-card control-card">

            <div className="card-title">
              Status Pompa A
            </div>

            <button
              className={
                `control-button ${
                  pompaA
                    ? "button-active"
                    : "button-off"
                }`
              }
              onClick={togglePompaA}
            >

              <span className="button-dot"></span>

              {pompaA
                ? "Aktif"
                : "Mati"}

            </button>

            <div className="card-description">
              Klik untuk mengubah status
            </div>

          </div>

        </div>


        {/* =================================================
            BARIS KEDUA
        ================================================= */}

        <div className="middle-section">

          {/* POMPA B */}

          <div className="dashboard-card control-card">

            <div className="card-title">
              Status Pompa B
            </div>

            <button
              className={
                `control-button ${
                  pompaB
                    ? "button-active"
                    : "button-off"
                }`
              }
              onClick={togglePompaB}
            >

              <span className="button-dot"></span>

              {pompaB
                ? "Aktif"
                : "Mati"}

            </button>

            <div className="card-description">
              Klik untuk mengubah status
            </div>

          </div>


          {/* PENGADUK */}

          <div className="dashboard-card control-card">

            <div className="card-title">
              Pengaduk
            </div>

            <button
              className={
                `control-button ${
                  pengaduk
                    ? "button-active"
                    : "button-off"
                }`
              }
              onClick={togglePengaduk}
            >

              <span className="button-dot"></span>

              {pengaduk
                ? "Aktif"
                : "Mati"}

            </button>

            <div className="card-description">
              Klik untuk mengubah status
            </div>

          </div>


          {/* =================================================
              INFORMASI SISTEM
          ================================================= */}

          <div className="info-card">

            <h3>
              Informasi Sistem
            </h3>


            {/* STATUS SISTEM */}

            <div
              className={
                `system-status ${
                  kondisiNormal
                    ? "system-normal"
                    : kondisiLow
                    ? "system-low"
                    : kondisiHigh
                    ? "system-high"
                    : "system-low"
                }`
              }
            >

              <span className="status-icon">

                {kondisiNormal
                  ? "✓"
                  : "!"}

              </span>

              <span>
                {kondisiSistem}
              </span>

            </div>


            {/* DETAIL */}

            <div className="system-detail">

              <div>
                Selisih Saat Ini :

                <strong>
                  {" "}
                  {latest.error ?? 0}
                  {" "}
                  ppm
                </strong>
              </div>


              <div>
                Response Time :

                <strong>
                  {" "}
                  {latest.response_time ?? 0}
                  {" "}
                  detik
                </strong>
              </div>

            </div>

          </div>


          {/* =================================================
              INFORMASI TANAMAN
          ================================================= */}

          <div className="info-card plant-card">

            <h3>
              Informasi Tanaman
            </h3>


            <div className="plant-detail">

              <p>

                <span>
                  Tanggal Tanam
                </span>

                <strong>
                  {
                    tanamanAktif ? formatTanggal(tanamanAktif.tanggal_tanam) : "-"
                  }
                </strong>

              </p>


              <p>

                <span>
                  Umur Tanaman
                </span>

                <strong>
                  {
                    tanamanAktif ? (tanamanAktif.umur_tanaman ?? hitungUmur(tanamanAktif.tanggal_tanam)) : "-"
                  }
                  {" "}
                  hari
                </strong>

              </p>


              <p>

                <span>
                  Fase
                </span>

                <strong>
                  {
                    tanamanAktif ? namaFase(tanamanAktif.fase_pertumbuhan) : "-"
                  }
                </strong>

              </p>


              <p>

                <span>
                  Setpoint
                </span>

                <strong>
                  {
                    tanamanAktif?.setpoint ?? "-"
                  }
                  {" "}
                  ppm
                </strong>

              </p>

            </div>

          </div>

        </div>


        {/* =================================================
            GRAFIK
        ================================================= */}

        <section className="chart-card">

          <div className="chart-header">

            <div>

              <h3>
                Grafik Monitoring TDS
              </h3>

              <p>
                Perbandingan TDS aktual dengan setpoint
              </p>

            </div>

          </div>


          <div className="chart-container">

            {history.length > 0 ? (

              <ResponsiveContainer width="100%" height={300}>
                <LineChart
                  data={history}
                  margin={{ top: 8, right: 12, left: -10, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="7 8" stroke="#dedede" />
                  <XAxis
                    dataKey="tanggalGrafik"
                    tick={{ fontSize: 10, fill: "#444" }}
                    axisLine={{ stroke: "#d5d5d5" }}
                    tickLine={false}
                    minTickGap={34}
                    interval="preserveStartEnd"
                  />
                  <YAxis
                    domain={([dataMin, dataMax]) => [
                      Math.floor(Math.min(600, dataMin) / 100) * 100,
                      Math.ceil(Math.max(1200, dataMax) / 100) * 100,
                    ]}
                    tick={{ fontSize: 10, fill: "#444" }}
                    axisLine={false}
                    tickLine={false}
                    width={45}
                    tickCount={7}
                  />
                  <Tooltip
                    labelFormatter={(_, payload) =>
                      payload?.[0]?.payload?.waktu || "-"
                    }
                    formatter={(value, name) => [
                      value == null ? "-" : `${Number(value).toFixed(1)} ppm`,
                      name,
                    ]}
                    contentStyle={{
                      borderRadius: "8px",
                      border: "1px solid #ddd",
                      fontSize: "11px",
                      background: "#fff",
                    }}
                  />
                  <Legend
                    verticalAlign="top"
                    align="right"
                    height={25}
                    wrapperStyle={{ fontSize: "10px" }}
                  />
                  {[800, 1000, 1100].map((level) => (
                    <ReferenceLine
                      key={level}
                      y={level}
                      stroke="#ef9b9b"
                      strokeDasharray="8 8"
                      strokeWidth={1}
                      ifOverflow="extendDomain"
                    />
                  ))}
                  <Line
                    type="monotone"
                    dataKey="tds_smooth"
                    name="TDS Aktual"
                    stroke="#4c91d9"
                    strokeWidth={1.7}
                    dot={{ r: 2.4, fill: "#4c91d9", strokeWidth: 0 }}
                    activeDot={{ r: 4 }}
                    connectNulls={false}
                    isAnimationActive={false}
                  />
                  <Line
                    type="stepAfter"
                    dataKey="setpoint"
                    name="Setpoint"
                    stroke="#e77c7c"
                    strokeWidth={1.4}
                    strokeDasharray="8 5"
                    dot={false}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>

            ) : (

              <div className="empty-chart">
                Belum ada data grafik
              </div>

            )}

          </div>

        </section>

        {/* HISTORI DATA TERBARU - 12 DATA TERAKHIR DARI LIVLAB */}
        <section className="recent-history-card">
          <div className="recent-history-header">
            <h3>Histori Data Terbaru</h3>
            <a href="/histori" className="recent-history-link">Lihat semua data</a>
          </div>
          <div className="recent-history-scroll">
            <table className="recent-history-table">
              <thead>
                <tr>
                  <th>No</th><th>Waktu</th><th>TDS (ppm)</th>
                  <th>Setpoint (ppm)</th><th>Suhu</th><th>pH</th>
                  <th>Tinggi Air (cm)</th><th>Pengaduk</th><th>Error</th>
                  <th>Pompa A</th><th>Pompa B</th><th>Kondisi</th>
                </tr>
              </thead>
              <tbody>
                {recentEvents.length > 0 ? recentEvents.map((item, index) => (
                  <tr key={item.event_id ?? `${item.timestamp}-${index}`}>
                    <td>{index + 1}</td>
                    <td>{waktuTabel(item.timestamp)}</td>
                    <td>{nilaiTabel(item.tds_aktual)}</td>
                    <td>{nilaiTabel(item.setpoint)}</td>
                    <td>{nilaiTabel(item.suhu_air)}</td>
                    <td>{nilaiTabel(item.ph_aktual)}</td>
                    <td>{nilaiTabel(item.tinggi_air)}</td>
                    <td className={statusPerangkat(item.status_pengaduk) === "ON" ? "recent-on" : "recent-off"}>{statusPerangkat(item.status_pengaduk)}</td>
                    <td>{nilaiTabel(item.error)}</td>
                    <td className={statusPerangkat(item.status_pompa_a) === "ON" ? "recent-on" : "recent-off"}>{statusPerangkat(item.status_pompa_a)}</td>
                    <td className={statusPerangkat(item.status_pompa_b) === "ON" ? "recent-on" : "recent-off"}>{statusPerangkat(item.status_pompa_b)}</td>
                    <td>{kondisiTabel(item.kondisi_sistem)}</td>
                  </tr>
                )) : (
                  <tr><td colSpan={12}>Belum ada data histori dari LivLab</td></tr>
                )}
              </tbody>
            </table>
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
           DASHBOARD
        ================================================= */

        .dashboard-page {

          position: relative;

          min-height: 100vh;

          background:
            #dfeae2;

          color:
            #26332f;
        }


        /* =================================================
           CONTENT
        ================================================= */

        .dashboard-content {

          width: 100%;

          padding:
            105px 30px 40px;
        }


        /* =================================================
           TOP CARDS
        ================================================= */

        .top-cards {

          width: 100%;

          display: grid;

          grid-template-columns:
            repeat(
              6,
              minmax(0, 1fr)
            );

          gap: 16px;

          align-items: stretch;

          margin-bottom: 18px;
        }


        /* =================================================
           CARD
        ================================================= */

        .dashboard-card {

          width: 100%;

          height: 125px;

          background:
            #ffffff;

          border:
            1px solid #dfe7e2;

          border-radius:
            15px;

          overflow:
            hidden;

          box-shadow:
            0 3px 8px
            rgba(
              0,
              0,
              0,
              0.12
            );

          transition:
            transform 0.2s ease,
            box-shadow 0.2s ease;
        }


        .dashboard-card:hover {

          transform:
            translateY(-2px);

          box-shadow:
            0 6px 14px
            rgba(
              0,
              0,
              0,
              0.14
            );
        }


        /* =================================================
           CARD TITLE
        ================================================= */

        .dashboard-card >
        .card-title {

          width: 100%;

          min-height: 35px;

          display: flex;

          align-items: center;

          justify-content: center;

          padding: 7px 10px;

          background:
            #5F9F78;

          color:
            #ffffff;

          border-radius:
            15px 15px 8px 8px;

          font-size:
            14px;

          font-weight:
            600;

          white-space:
            nowrap;

          overflow:
            hidden;

          text-overflow:
            ellipsis;
        }


        /* =================================================
           NILAI
        ================================================= */

        .card-value {

          display: flex;

          align-items: center;

          justify-content: center;

          gap: 4px;

          margin-top: 14px;

          color:
            #263d35;

          font-size:
            28px;

          font-weight:
            700;
        }


        .card-value span {

          font-size:
            14px;

          color:
            #73827c;

          font-weight:
            500;
        }


        /* =================================================
           DESKRIPSI
        ================================================= */

        .card-description {

          margin-top: 7px;

          text-align: center;

          font-size: 12px;

          color:
            #8a9691;
        }


        /* =================================================
           CONTROL CARD
        ================================================= */

        .control-card {

          height: 125px;
        }


        /* =================================================
           BUTTON
        ================================================= */

        .control-button {

          border: none;

          outline: none;

          cursor: pointer;

          width: 105px;

          height: 40px;

          display: flex;

          align-items: center;

          justify-content: center;

          gap: 8px;

          margin:
            15px auto 7px;

          border-radius:
            22px;

          font-family:
            inherit;

          font-size:
            14px;

          font-weight:
            600;

          transition:
            all 0.2s ease;
        }


        .control-button:hover {

          transform:
            scale(1.04);
        }


        .control-button:active {

          transform:
            scale(0.97);
        }


        /* =================================================
           BUTTON AKTIF
        ================================================= */

        .button-active {

          background:
            #e4f3e9;

          color:
            #3d9658;

          box-shadow:
            inset 0 0 0 1px
            #b9dcc4;
        }


        /* =================================================
           BUTTON MATI
        ================================================= */

        .button-off {

          background:
            #f1f3f2;

          color:
            #7a8580;

          box-shadow:
            inset 0 0 0 1px
            #dfe3e1;
        }


        .button-dot {

          width: 9px;

          height: 9px;

          border-radius: 50%;

          background:
            currentColor;
        }


        /* =================================================
           MIDDLE SECTION
        ================================================= */

        .middle-section {

          width: 100%;

          display: grid;

          grid-template-columns:
            1fr
            1fr
            1.45fr
            1.45fr;

          gap: 16px;

          align-items: stretch;

          margin-bottom: 18px;
        }


        .middle-section
        .control-card {

          height:
            155px;

          min-height:
            155px;
        }


        /* =================================================
           INFO CARD
        ================================================= */

        .info-card {

          width: 100%;

          height:
            155px;

          min-height:
            155px;

          padding:
            12px 14px;

          background:
            #ffffff;

          border:
            1px solid #dfe7e2;

          border-radius:
            15px;

          box-shadow:
            0 3px 8px
            rgba(
              0,
              0,
              0,
              0.12
            );

          overflow:
            hidden;
        }


        /* =================================================
           JUDUL INFO
        ================================================= */

        .info-card h3 {

          margin: 0;

          padding:
            0 2px 8px;

          border-bottom:
            1px solid #dedede;

          color:
            #333333;

          font-size:
            14px;

          font-weight:
            600;

          line-height:
            1.2;
        }


        /* =================================================
           STATUS SISTEM
        ================================================= */

        .system-status {

          width: 100%;

          display: flex;

          align-items: center;

          justify-content: center;

          gap: 8px;

          margin:
            15px auto 16px;

          font-size:
            17px;

          font-weight:
            500;

          text-align:
            center;
        }


        /* =================================================
           NORMAL = HIJAU
        ================================================= */

        .system-normal {

          color:
            #4d9b68;
        }


        .system-normal .status-icon {

          background:
            #5F9F78;
        }


        /* =================================================
           DI BAWAH SETPOINT = MERAH
        ================================================= */

        .system-low {

          color:
            #d95353;
        }


        .system-low .status-icon {

          background:
            #d95353;
        }


        /* =================================================
           DI ATAS SETPOINT = KUNING
        ================================================= */

        .system-high {

          color:
            #d69b3d;
        }


        .system-high .status-icon {

          background:
            #d69b3d;
        }


        /* =================================================
           ICON STATUS
        ================================================= */

        .status-icon {

          width:
            22px;

          height:
            22px;

          display:
            flex;

          align-items:
            center;

          justify-content:
            center;

          flex-shrink:
            0;

          border-radius:
            50%;

          color:
            #ffffff;

          font-size:
            13px;

          font-weight:
            600;
        }


        /* =================================================
           DETAIL SISTEM
        ================================================= */

        .system-detail {

          width: 100%;

          display: flex;

          align-items: center;

          justify-content:
            space-between;

          gap: 10px;

          padding-top:
            8px;

          border-top:
            1px solid #eeeeee;

          color:
            #999999;

          font-size:
            10px;

          white-space:
            nowrap;
        }


        .system-detail strong {

          font-size:
            10px;

          font-weight:
            500;

          color:
            #777777;
        }


        /* =================================================
           INFORMASI TANAMAN
        ================================================= */

        .plant-detail {

          padding-top:
            3px;
        }


        .plant-detail p {

          display: flex;

          align-items:
            center;

          justify-content:
            space-between;

          gap: 10px;

          margin:
            6px 0;

          font-size:
            11px;

          color:
            #555555;
        }


        .plant-detail p span {

          white-space:
            nowrap;
        }


        .plant-detail strong {

          font-size:
            11px;

          font-weight:
            500;

          color:
            #333333;

          text-align:
            right;

          white-space:
            nowrap;

          overflow:
            hidden;

          text-overflow:
            ellipsis;
        }


        /* =================================================
           GRAFIK
        ================================================= */

        .chart-card {

          width:
            100%;

          height:
            370px;

          padding:
            18px 22px 12px;

          background:
            #ffffff;

          border:
            1px solid #dfe7e2;

          border-radius:
            17px;

          box-shadow:
            0 3px 8px
            rgba(
              0,
              0,
              0,
              0.12
            );

          overflow:
            hidden;
        }


        .chart-header {

          width:
            100%;

          height:
            45px;

          display:
            flex;

          align-items:
            flex-start;

          justify-content:
            space-between;
        }


        .chart-header h3 {

          margin: 0;

          color:
            #263d35;

          font-size:
            17px;

          font-weight:
            600;
        }


        .chart-header p {

          margin:
            5px 0 0;

          color:
            #8a9691;

          font-size:
            12px;
        }


        .chart-container {

          width:
            100%;

          height:
            300px;
        }


        .empty-chart {

          width:
            100%;

          height:
            300px;

          display:
            flex;

          align-items:
            center;

          justify-content:
            center;

          color:
            #8a9691;

          font-size:
            14px;
        }


        /* =================================================
           RESPONSIVE
        ================================================= */

        @media (max-width: 1200px) {

          .top-cards {

            grid-template-columns:
              repeat(
                3,
                1fr
              );
          }


          .middle-section {

            grid-template-columns:
              repeat(
                2,
                1fr
              );
          }
        }


        @media (max-width: 768px) {

          .dashboard-content {

            padding:
              105px 15px 30px;
          }


          .top-cards {

            grid-template-columns:
              repeat(
                2,
                1fr
              );

            gap:
              12px;
          }


          .middle-section {

            grid-template-columns:
              1fr;

            gap:
              12px;
          }


          .dashboard-card {

            height:
              125px;
          }


          .middle-section
          .control-card,

          .middle-section
          .info-card {

            height:
              145px;

            min-height:
              145px;
          }


          .chart-card {

            height:
              350px;

            padding:
              16px;
          }


          .chart-container {

            height:
              280px;
          }
        }


        @media (max-width: 700px) {

          .dashboard-content {

            padding:
              20px 15px 30px;
          }
        }


        @media (max-width: 500px) {

          .top-cards {

            grid-template-columns:
              1fr;
          }


          .dashboard-content {

            padding:
              20px 10px 25px;
          }


          .card-value {

            font-size:
              25px;
          }


          .info-card {

            height:
              auto;

            min-height:
              150px;
          }


          .chart-card {

            height:
              340px;
          }
        }


        /* Tambahan khusus tabel histori; CSS asli di atas tidak diubah. */
        .recent-history-card { width: 100%; margin-top: 18px; padding: 18px 20px 22px; background: #fff; border: 1px solid #dfe7e2; border-radius: 17px; box-shadow: 0 3px 8px rgba(0,0,0,.12); }
        .recent-history-header { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 14px; }
        .recent-history-header h3 { margin: 0; font-size: 17px; font-weight: 600; color: #263d35; }
        .recent-history-link { display: inline-flex; align-items: center; justify-content: center; text-decoration: none; padding: 8px 14px; border-radius: 18px; background: #f3f5f3; color: #8a9691; font-size: 11px; white-space: nowrap; }
        .recent-history-scroll { width: 100%; overflow-x: auto; border: 1px solid #e2e6e3; border-radius: 13px; }
        .recent-history-table { width: 100%; min-width: 1050px; border-collapse: collapse; font-size: 11px; text-align: center; color: #36443e; }
        .recent-history-table thead { background: #f0f1f0; }
        .recent-history-table th { padding: 12px 7px; font-weight: 600; white-space: nowrap; }
        .recent-history-table td { padding: 8px 7px; border-top: 1px solid #eceeed; }
        .recent-history-table th + th, .recent-history-table td + td { border-left: 1px solid #eceeed; }
        .recent-history-table tbody tr:hover { background: #f8fbf9; }
        .recent-history-table .recent-on { color: #4d9b68; font-weight: 600; }
        .recent-history-table .recent-off { color: #d95353; font-weight: 600; }

      `}</style>

    </div>
  );
}