import { getHistory } from "../services/livlabApi";
import { useEffect, useState } from "react";
import { Icon } from "@iconify/react";
import * as XLSX from "xlsx";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

import Navbar from "../components/Navbar";

// Kondisi sistem dari LivLab: 0 = Tidak Normal, 1 = Normal.
function formatKondisiSistem(value) {
  if (value === null || value === undefined || String(value).trim() === "") return "-";
  const normalized = String(value).trim().toLowerCase();
  if (normalized === "0" || normalized === "tidak normal") return "Tidak Normal";
  if (normalized === "1" || normalized === "normal") return "Normal";
  return "-";
}

function Histori() {
  

  const [data, setData] = useState([]);
  const [filterPompa, setFilterPompa] = useState("Semua");
  const [selectedBatch, setSelectedBatch] = useState("Semua");
  const [tanggalMulai, setTanggalMulai] = useState("");
  const [tanggalAkhir, setTanggalAkhir] = useState("");
  const [appliedFilters, setAppliedFilters] = useState({ batch: "Semua", pompa: "Semua", mulai: "", akhir: "" });
  const [showData, setShowData] = useState(true);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);

  const rowsPerPage = 50;

  // ==========================================
  // AMBIL DATA HISTORI
  // ==========================================
  useEffect(() => {
    getHistory({ page: 1, pageSize: 1000, sort: "desc" })
      .then((result) => {
        console.log("Data histori:", result);

        const historyArray = Array.isArray(result)
          ? result
          : result.data || [];

        const formattedData = historyArray.map(
          (item, index) => ({
            id: index + 1,
            batch: String(item.nama_batch ?? item.batch ?? "").trim(),
            timestamp: item._time || item.timestamp || item.event_timestamp || "",

            waktu: (item._time || item.timestamp || item.event_timestamp)
              ? new Date(item._time || item.timestamp || item.event_timestamp).toLocaleString(
                  "id-ID",
                  {
                    day: "2-digit",
                    month: "2-digit",
                    hour: "2-digit",
                    minute: "2-digit",
                    second: "2-digit",
                  }
                )
              : "-",

            tds: Number(item.tds_aktual) || 0,

            setpoint:
              Number(item.setpoint) || 0,

            suhu:
              Number(item.suhu_air) || 0,

            ph:
              Number(item.ph_aktual) || 0,

            tinggiAir:
              Number(item.tinggi_air) || 0,

            pengaduk:
              item.status_pengaduk ?? "OFF",

            pompaA:
              item.status_pompa_a ?? "OFF",

            pompaB:
              item.status_pompa_b ?? "OFF",

            kondisi: formatKondisiSistem(
              item.kondisi_sistem ??
              item.metrics?.kondisi_sistem ??
              item.metrics?.["kondisi sistem"] ??
              item["kondisi sistem"] ??
              item.kondisiSistem ??
              item.kondisi ??
              null
            ),

            error:
              item.error ??
              Math.abs(
                (Number(item.tds_aktual) || 0) -
                  (Number(item.setpoint) || 0)
              ),
          })
        );

        // Data terbaru di atas
        // getHistory sudah mengembalikan urutan terbaru terlebih dahulu.

        setData(formattedData);
        setLoading(false);
      })
      .catch((error) => {
        console.error(
          "Gagal mengambil data histori:",
          error
        );

        setLoading(false);
      });
  }, []);

  // ==========================================
  // FILTER POMPA
  // ==========================================
  const batchOptions = [...new Set(data.map(item => item.batch).filter(Boolean))];
  const filteredData = data.filter((item) => {
    if (appliedFilters.batch !== "Semua" && item.batch !== appliedFilters.batch) return false;
    if (appliedFilters.pompa !== "Semua") {
      const matches = [item.pompaA, item.pompaB].some(value =>
        formatStatus(value) === appliedFilters.pompa
      );
      if (!matches) return false;
    }
    const date = item.timestamp ? new Date(item.timestamp) : null;
    if (appliedFilters.mulai || appliedFilters.akhir) {
      if (!date || Number.isNaN(date.getTime())) return false;
      const day = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
      if (appliedFilters.mulai && day < appliedFilters.mulai) return false;
      if (appliedFilters.akhir && day > appliedFilters.akhir) return false;
    }
    return true;
  });

  // ==========================================
  // PAGINATION
  // ==========================================
  const totalPages = Math.max(
    1,
    Math.ceil(
      filteredData.length / rowsPerPage
    )
  );

  const startIndex =
    (currentPage - 1) * rowsPerPage;

  const currentData = filteredData.slice(
    startIndex,
    startIndex + rowsPerPage
  );

  // ==========================================
  // FORMAT STATUS
  // ==========================================
  const formatStatus = (value) => {
    const status = String(value).toUpperCase();

    if (
      status === "AKTIF" ||
      status === "ACTIVE" ||
      status === "ON" ||
      status === "0"
    ) {
      return "ON";
    }

    return "OFF";
  };

  // Ekspor seluruh baris sesuai filter yang sudah diterapkan (bukan hanya halaman aktif).
  const exportHeaders = ["No", "Waktu", "Batch", "TDS (ppm)", "Setpoint (ppm)", "Suhu", "pH", "Tinggi Air (cm)", "Pengaduk", "Error", "Pompa A", "Pompa B", "Kondisi Sistem"];
  const exportRows = () => filteredData.map((item, index) => [
    index + 1,
    item.waktu,
    item.batch ? (/^batch\b/i.test(item.batch) ? item.batch : `Batch ${item.batch}`) : "-",
    item.tds,
    item.setpoint,
    item.suhu,
    item.ph,
    item.tinggiAir,
    formatStatus(item.pengaduk),
    item.error,
    formatStatus(item.pompaA),
    formatStatus(item.pompaB),
    item.kondisi,
  ]);
  const exportFilename = () => `Histori_LivLab_${new Date().toISOString().slice(0, 10)}`;
  const downloadBlob = (blob, filename) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };
  const downloadCSV = () => {
    const csvCell = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;
    const csv = [exportHeaders, ...exportRows()].map(row => row.map(csvCell).join(",")).join("\r\n");
    downloadBlob(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8;" }), `${exportFilename()}.csv`);
  };
  const downloadExcel = () => {
    const sheet = XLSX.utils.aoa_to_sheet([exportHeaders, ...exportRows()]);
    sheet["!cols"] = exportHeaders.map((header) => ({ wch: Math.max(header.length + 3, 15) }));
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, "Histori");
    XLSX.writeFile(workbook, `${exportFilename()}.xlsx`);
  };
  const downloadPDF = () => {
    const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a3" });
    pdf.setFontSize(15);
    pdf.text("Histori Monitoring LivLab", 14, 16);
    pdf.setFontSize(9);
    pdf.text(`Batch: ${appliedFilters.batch} | Pompa: ${appliedFilters.pompa} | Tanggal: ${appliedFilters.mulai || "Semua"} - ${appliedFilters.akhir || "Semua"}`, 14, 23);
    autoTable(pdf, {
      head: [exportHeaders],
      body: exportRows(),
      startY: 29,
      styles: { fontSize: 7, cellPadding: 2, overflow: "linebreak" },
      headStyles: { fillColor: [57, 150, 83] },
      margin: { left: 10, right: 10 },
    });
    pdf.save(`${exportFilename()}.pdf`);
  };

  const handleShowData = () => {
    setAppliedFilters({ batch: selectedBatch, pompa: filterPompa, mulai: tanggalMulai, akhir: tanggalAkhir });
    setCurrentPage(1);
    setShowData(true);
  };

  return (
    <>
      <Navbar />

      <style>{`

        /* ==========================================
           HALAMAN HISTORI
        ========================================== */

        .histori-page {
          min-height: 100vh;
          width: 100%;

          box-sizing: border-box;

          background: #dfeae2;

          padding: 105px 10px 20px;

          font-family: inherit;
        }


        /* ==========================================
           FILTER
        ========================================== */

        .histori-filter {
          display: flex;

          align-items: flex-end;

          gap: 12px;

          margin-left: 3px;

          margin-bottom: 12px;
        }


        .histori-filter-item {
          display: flex;

          flex-direction: column;

          gap: 4px;
        }


        .histori-filter-item label {
          margin-left: 4px;

          font-size: 12px;

          color: #777;
        }


        .histori-filter-item select {
          width: 115px;

          height: 37px;

          box-sizing: border-box;

          padding: 0 10px;

          border: none;

          border-radius: 7px;

          background: #fff;

          outline: none;

          font-family: inherit;

          font-size: 12px;

          color: #333;

          cursor: pointer;
        }


        /* ==========================================
           BUTTON TAMPILKAN
        ========================================== */

        .histori-show-button {
          width: 90px;

          height: 35px;

          padding: 0;

          border: none;

          border-radius: 12px;

          background: #399653;

          color: #fff;

          font-family: inherit;

          font-size: 10px;

          cursor: pointer;
        }


        /* ==========================================
           PERIODE
        ========================================== */

        .histori-period {
          display: flex;

          align-items: center;

          width: fit-content;

          min-width: 160px;

          height: 42px;

          box-sizing: border-box;

          margin: 0 0 11px 3px;

          padding: 0 10px;

          gap: 6px;

          background: #fff;

          border-radius: 7px;
        }


        /* ==========================================
           ICON CALENDAR ICONIFY
        ========================================== */

        .histori-calendar {
          width: 17px;

          height: 17px;

          flex-shrink: 0;

          color: #555;
        }


        /* ==========================================
           TEXT PERIODE
        ========================================== */

        .histori-period-content {
          display: flex;

          flex-direction: column;

          min-width: max-content;
        }


        .histori-period-content strong {
          font-size: 11px;

          font-weight: 500;

          line-height: 13px;

          color: #333;

          white-space: nowrap;
        }


        .histori-period-content span {
          font-size: 9px;

          line-height: 11px;

          color: #aaa;

          white-space: nowrap;
        }


        /* ==========================================
           CARD DATA MONITORING
        ========================================== */

        .histori-data-card {
          width: 100%;

          box-sizing: border-box;

          padding: 14px 9px 9px;

          background: #fff;

          border-radius: 17px;

          box-shadow:
            0 2px 3px
            rgba(0, 0, 0, 0.18);
        }


        /* ==========================================
           JUDUL DATA MONITORING
        ========================================== */

        .histori-data-title {
          margin: 0 0 10px 10px;

          font-size: 16px;

          font-weight: 500;

          color: #333;
        }



        /* Tombol ekspor sejajar judul Data Monitoring */
        .histori-data-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 10px;
          margin: 0 10px 10px;
        }
        .histori-data-header .histori-data-title {
          margin: 0;
        }
        .histori-export-actions {
          display: flex;
          align-items: center;
          justify-content: flex-end;
          flex-wrap: wrap;
          gap: 7px;
          margin-left: auto;
        }
        .histori-export-button {
          min-width: 75px;
          height: 30px;
          padding: 0 12px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 9px;
          border: none;
          border-radius: 9px;
          color: #fff;
          font-family: inherit;
          font-size: 11px;
          font-weight: 500;
          cursor: pointer;
          box-shadow: 0 1px 3px rgba(0, 0, 0, .12);
          transition: filter .2s ease;
        }
        .histori-export-button svg { width: 20px; height: 20px; flex-shrink: 0; }
        .histori-export-button:hover:not(:disabled) { filter: brightness(1.08); }
        .histori-export-button:disabled { opacity: .5; cursor: not-allowed; }
        .histori-export-csv { background: #465a75; }
        .histori-export-excel { background: #0f9856; }
        .histori-export-pdf { background: #d92e29; }

        /* ==========================================
           TABLE WRAPPER
        ========================================== */

        .histori-table-wrapper {
          width: 100%;

          box-sizing: border-box;

          overflow: hidden;

          border: 1px solid #ddd;

          border-radius: 15px;
        }


        /* ==========================================
           TABLE
        ========================================== */

        .histori-table {
          width: 100%;

          border-collapse: collapse;

          table-layout: fixed;

          font-size: 10px;

          color: #333;
        }


        /* ==========================================
           TABLE HEADER
        ========================================== */

        .histori-table th {
          height: 30px;

          padding: 3px 2px;

          box-sizing: border-box;

          background: #f4f4f4;

          border-right: 1px solid #dedede;

          border-bottom: 1px solid #dedede;

          text-align: center;

          vertical-align: middle;

          font-size: 10px;

          font-weight: 500;

          white-space: nowrap;
        }


        /* ==========================================
           TABLE DATA
        ========================================== */

        .histori-table td {
          height: 24px;

          padding: 2px 3px;

          box-sizing: border-box;

          border-right: 1px solid #e1e1e1;

          border-bottom: 1px solid #e1e1e1;

          text-align: center;

          vertical-align: middle;

          font-size: 10px;

          white-space: nowrap;

          overflow: hidden;
        }


        .histori-table th:last-child,
        .histori-table td:last-child {
          border-right: none;
        }


        .histori-table tbody tr:last-child td {
          border-bottom: none;
        }


        /* ==========================================
           LEBAR KOLOM
        ========================================== */

        .histori-table th:nth-child(1),
        .histori-table td:nth-child(1) {
          width: 4%;
        }


        .histori-table th:nth-child(2),
        .histori-table td:nth-child(2) {
          width: 12%;
        }


        .histori-table th:nth-child(3),
        .histori-table td:nth-child(3) {
          width: 8%;
        }


        .histori-table th:nth-child(4),
        .histori-table td:nth-child(4) {
          width: 10%;
        }


        .histori-table th:nth-child(5),
        .histori-table td:nth-child(5) {
          width: 6%;
        }


        .histori-table th:nth-child(6),
        .histori-table td:nth-child(6) {
          width: 5%;
        }


        .histori-table th:nth-child(7),
        .histori-table td:nth-child(7) {
          width: 10%;
        }


        .histori-table th:nth-child(8),
        .histori-table td:nth-child(8) {
          width: 9%;
        }


        .histori-table th:nth-child(9),
        .histori-table td:nth-child(9) {
          width: 7%;
        }


        .histori-table th:nth-child(10),
        .histori-table td:nth-child(10) {
          width: 7%;
        }


        .histori-table th:nth-child(11),
        .histori-table td:nth-child(11) {
          width: 7%;
        }


        .histori-table th:nth-child(12),
        .histori-table td:nth-child(12) {
          width: 15%;
        }


        /* ==========================================
           STATUS
        ========================================== */

        .histori-status-on {
          color: #42a75d;

          font-size: 10px;

          font-weight: 500;
        }


        .histori-status-off {
          color: #ed7474;

          font-size: 10px;

          font-weight: 500;
        }


        /* ==========================================
           PAGINATION
        ========================================== */

        .histori-pagination {
          display: flex;

          align-items: center;

          justify-content: center;

          gap: 18px;

          margin-top: 7px;
        }


        .histori-pagination button {
          width: 90px;

          height: 34px;

          padding: 0;

          border: none;

          border-radius: 11px;

          font-family: inherit;

          font-size: 9px;

          color: white;

          cursor: pointer;
        }


        /* Tombol halaman aktif: hijau lebih menyala. */
        .histori-prev,
        .histori-next {
          background: #35b968;
          transition: background 0.2s ease;
        }

        .histori-prev:hover:not(:disabled),
        .histori-next:hover:not(:disabled) {
          background: #259b52;
        }

        /* Tombol yang belum dapat diklik: hijau pucat. */
        .histori-pagination button:disabled {
          background: #a7d3b3;
          cursor: default;
          opacity: 0.65;
        }


        .histori-page-number {
          min-width: 25px;

          text-align: center;

          font-size: 13px;

          color: #333;
        }


        /* ==========================================
           LOADING
        ========================================== */

        .histori-loading {
          padding: 40px;

          text-align: center;

          font-size: 13px;

          color: #777;
        }


        /* ==========================================
           RESPONSIVE
        ========================================== */

        @media (max-width: 900px) {

          .histori-page {
            padding-top: 100px;
          }

          .histori-table-wrapper {
            overflow-x: auto;
          }

          .histori-table {
            min-width: 850px;
          }

        }

      `}</style>


      {/* ========================================
          CONTENT
      ======================================== */}

      <main className="histori-page">

        {/* ========================================
            FILTER
        ======================================== */}

        <div className="histori-filter">

          {/* BATCH */}

          <div className="histori-filter-item">

            <label>
              Batch
            </label>

            <select value={selectedBatch} onChange={(e) => {
              setSelectedBatch(e.target.value);
              setShowData(false);
            }}>
              <option value="Semua">Semua Batch</option>
              {batchOptions.map(name => (
                <option key={name} value={name}>
                  {/^(batch)\b/i.test(name) ? name : `Batch ${name}`}
                </option>
              ))}
            </select>

          </div>


          {/* STATUS POMPA */}

          <div className="histori-filter-item">

            <label>
              Status Pompa
            </label>

            <select
              value={filterPompa}
              onChange={(e) => {
                setFilterPompa(
                  e.target.value
                );

                setShowData(false);
              }}
            >

              <option value="Semua">
                Semua
              </option>

              <option value="ON">
                ON
              </option>

              <option value="OFF">
                OFF
              </option>

            </select>

          </div>


          {/* TANGGAL */}
          <div className="histori-filter-item">
            <label>Tanggal Mulai</label>
            <input type="date" value={tanggalMulai} onChange={(e) => {
              setTanggalMulai(e.target.value);
              setShowData(false);
            }} style={{ width: 140, height: 37, padding: "0 10px", border: "none", borderRadius: 7, background: "#fff", outline: "none", fontFamily: "inherit", fontSize: 12, color: "#333" }} />
          </div>
          <div className="histori-filter-item">
            <label>Tanggal Akhir</label>
            <input type="date" value={tanggalAkhir} onChange={(e) => {
              setTanggalAkhir(e.target.value);
              setShowData(false);
            }} style={{ width: 140, height: 37, padding: "0 10px", border: "none", borderRadius: 7, background: "#fff", outline: "none", fontFamily: "inherit", fontSize: 12, color: "#333" }} />
          </div>

          {/* BUTTON */}

          <button
            className="histori-show-button"
            onClick={handleShowData}
          >
            Tampilkan Data
          </button>



        </div>


        {/* ========================================
            DATA MONITORING
        ======================================== */}

        <div className="histori-data-card">

          <div className="histori-data-header">
            <h3 className="histori-data-title">Data Monitoring</h3>
            <div className="histori-export-actions" aria-label="Unduh data monitoring">
              <button className="histori-export-button histori-export-csv" type="button" onClick={downloadCSV} disabled={loading || !showData || filteredData.length === 0}><Icon icon="solar:file-download-linear" aria-hidden="true" />CSV</button>
              <button className="histori-export-button histori-export-excel" type="button" onClick={downloadExcel} disabled={loading || !showData || filteredData.length === 0}><Icon icon="solar:document-add-linear" aria-hidden="true" />Excel</button>
              <button className="histori-export-button histori-export-pdf" type="button" onClick={downloadPDF} disabled={loading || !showData || filteredData.length === 0}><Icon icon="solar:file-text-linear" aria-hidden="true" />PDF</button>
            </div>
          </div>


          {loading ? (

            <div className="histori-loading">
              Memuat data...
            </div>

          ) : !showData ? null : (

            <>

              {/* ==================================
                  TABLE
              ================================== */}

              <div className="histori-table-wrapper">

                <table className="histori-table">

                  <thead>

                    <tr>

                      <th>
                        No
                      </th>

                      <th>
                        Waktu
                      </th>
                      <th>Batch</th>

                      <th>
                        TDS (ppm)
                      </th>

                      <th>
                        Setpoint(ppm)
                      </th>

                      <th>
                        Suhu
                      </th>

                      <th>
                        pH
                      </th>

                      <th>
                        Tinggi Air(cm)
                      </th>

                      <th>
                        Pengaduk
                      </th>

                      <th>
                        Error
                      </th>

                      <th>
                        Pompa A
                      </th>

                      <th>
                        Pompa B
                      </th>

                      <th>
                        Kondisi
                      </th>

                    </tr>

                  </thead>


                  <tbody>

                    {currentData.map(
                      (item, index) => {

                        const pengaduk =
                          formatStatus(
                            item.pengaduk
                          );

                        const pompaA =
                          formatStatus(
                            item.pompaA
                          );

                        const pompaB =
                          formatStatus(
                            item.pompaB
                          );

                        return (

                          <tr key={item.id}>

                            <td>
                              {startIndex +
                                index +
                                1}
                            </td>

                            <td>
                              {item.waktu}
                            </td>
                            <td>{item.batch ? (/^batch\b/i.test(item.batch) ? item.batch : `Batch ${item.batch}`) : "-"}</td>

                            <td>
                              {item.tds}
                            </td>

                            <td>
                              {item.setpoint}
                            </td>

                            <td>
                              {item.suhu}
                            </td>

                            <td>
                              {item.ph}
                            </td>

                            <td>
                              {item.tinggiAir}
                            </td>


                            {/* PENGADUK */}

                            <td>

                              <span
                                className={
                                  pengaduk === "ON"
                                    ? "histori-status-on"
                                    : "histori-status-off"
                                }
                              >
                                {pengaduk}
                              </span>

                            </td>


                            {/* ERROR */}

                            <td>
                              {item.error}
                            </td>


                            {/* POMPA A */}

                            <td>

                              <span
                                className={
                                  pompaA === "ON"
                                    ? "histori-status-on"
                                    : "histori-status-off"
                                }
                              >
                                {pompaA}
                              </span>

                            </td>


                            {/* POMPA B */}

                            <td>

                              <span
                                className={
                                  pompaB === "ON"
                                    ? "histori-status-on"
                                    : "histori-status-off"
                                }
                              >
                                {pompaB}
                              </span>

                            </td>


                            {/* KONDISI */}

                            <td>
                              {item.kondisi}
                            </td>

                          </tr>

                        );
                      }
                    )}

                  </tbody>

                </table>

              </div>


              {/* ==================================
                  PAGINATION
              ================================== */}

              <div className="histori-pagination">

                <button
                  className="histori-prev"

                  disabled={
                    currentPage === 1
                  }

                  onClick={() =>
                    setCurrentPage(
                      (prev) =>
                        prev - 1
                    )
                  }
                >
                  Sebelumnya
                </button>


                <span className="histori-page-number">
                  {currentPage}/{totalPages}
                </span>


                <button
                  className="histori-next"

                  disabled={
                    currentPage ===
                    totalPages
                  }

                  onClick={() =>
                    setCurrentPage(
                      (prev) =>
                        prev + 1
                    )
                  }
                >
                  Selanjutnya
                </button>

              </div>

            </>

          )}

        </div>

      </main>
    </>
  );
}

export default Histori;