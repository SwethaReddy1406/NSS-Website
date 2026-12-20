import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Header from "../components/Header";
import Footer from "../components/Footer";
import { apiFetch } from "../api.js";
import { jsPDF } from "jspdf";
import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  ImageRun,
  Table,
  TableRow,
  TableCell,
  AlignmentType,
  WidthType,
  BorderStyle,
  Header as DocxHeader,
  HorizontalPositionAlign,
  HorizontalPositionRelativeFrom,
  VerticalPositionRelativeFrom,
  TextWrappingType
} from "docx";
import "./Documentation.css";

const documentTypes = [
  { value: "ACTIVITY_REPORT", label: "Activity Report", description: "Prepare a formal report for an NSS activity." },
  { value: "MONTHLY_REPORT", label: "Monthly Report", description: "Summarize NSS activities conducted during a month." },
  { value: "ANNUAL_REPORT", label: "Annual Report", description: "Prepare the annual NSS report." },
  { value: "MINUTES_OF_MEETING", label: "Minutes of Meeting", description: "Record meeting discussions and decisions." },
  { value: "PERMISSION_LETTER", label: "Permission Letter", description: "Draft an official permission request." },
  { value: "BUDGET_PLAN", label: "Budget Plan", description: "Prepare an estimated activity budget." }
];

const questionnaires = {
  ACTIVITY_REPORT: [
    { name: "activityTitle", label: "Activity title", required: true },
    { name: "date", label: "Date of activity", type: "date", required: true },
    { name: "venue", label: "Venue", required: true },
    { name: "unit", label: "NSS Unit", placeholder: "Example: Unit 1" },
    { name: "objectives", label: "Objectives of the activity", multiline: true, required: true },
    { name: "participants", label: "Total number of participants / volunteers", type: "number" },
    { name: "description", label: "Brief description of the activity", multiline: true, required: true, placeholder: "Briefly describe what actually happened during the activity." },
    { name: "outcomes", label: "Outcomes and achievements", multiline: true, placeholder: "Mention actual outcomes, if available." },
    { name: "attendance", label: "Attendance details", multiline: true, placeholder: "Enter volunteer IDs or attendance details, if available." }
  ],
  MONTHLY_REPORT: [
    { name: "month", label: "Month", required: true },
    { name: "year", label: "Year", type: "number", required: true },
    { name: "unit", label: "NSS Unit" },
    { name: "activities", label: "Activities conducted", multiline: true, required: true, placeholder: "Mention each activity with its date, title and brief description." },
    { name: "participants", label: "Total participation count", type: "number" },
    { name: "achievements", label: "Major achievements and highlights", multiline: true },
    { name: "challenges", label: "Challenges faced", multiline: true },
    { name: "remarks", label: "Additional remarks", multiline: true }
  ],
  ANNUAL_REPORT: [
    { name: "academicYear", label: "Academic year", placeholder: "2026-27", required: true },
    { name: "reportingPeriod", label: "Reporting period", placeholder: "June 2026 - May 2027", required: true },
    { name: "activities", label: "Month-wise activities conducted", multiline: true, required: true, placeholder: "Mention months, activity titles, dates and descriptions." },
    { name: "volunteers", label: "Total active volunteers", type: "number" },
    { name: "participants", label: "Total participation count", type: "number" },
    { name: "achievements", label: "Major achievements and awards", multiline: true },
    { name: "impact", label: "Community impact and outcomes", multiline: true },
    { name: "futurePlans", label: "Future plans", multiline: true }
  ],
  MINUTES_OF_MEETING: [
    { name: "meetingTitle", label: "Meeting title", required: true },
    { name: "date", label: "Meeting date", type: "date", required: true },
    { name: "time", label: "Meeting time", required: true },
    { name: "venue", label: "Venue", required: true },
    { name: "chairperson", label: "Chairperson" },
    { name: "attendees", label: "Members present", multiline: true, required: true },
    { name: "agenda", label: "Meeting agenda", multiline: true, required: true },
    { name: "discussions", label: "Discussions held", multiline: true, required: true },
    { name: "decisions", label: "Decisions taken", multiline: true },
    { name: "actionItems", label: "Action items and responsible persons", multiline: true }
  ],
  PERMISSION_LETTER: [
    { name: "recipient", label: "Recipient name / designation", required: true },
    { name: "institution", label: "Department / institution", required: true },
    { name: "subject", label: "Subject of the letter", required: true },
    { name: "activity", label: "Activity / programme name", required: true },
    { name: "date", label: "Proposed date", type: "date" },
    { name: "time", label: "Proposed time" },
    { name: "venue", label: "Proposed venue" },
    { name: "purpose", label: "Purpose of the request", multiline: true, required: true },
    { name: "permission", label: "Specific permission requested", multiline: true, required: true },
    { name: "signatory", label: "Sender name and designation" }
  ],
  BUDGET_PLAN: [
    { name: "activity", label: "Activity / programme title", required: true },
    { name: "date", label: "Proposed activity date", type: "date" },
    { name: "venue", label: "Venue", required: true },
    { name: "objectives", label: "Purpose of the programme", multiline: true, required: true },
    { name: "items", label: "Budget items", multiline: true, required: true, placeholder: "Enter one item per line, including quantity and estimated unit cost.\nExample: Refreshments - 50 packets - Rs. 20 each\nPrinting - 100 pages - Rs. 2 per page" },
    { name: "funding", label: "Proposed funding source" },
    { name: "notes", label: "Additional budget notes", multiline: true }
  ]
};

const NSS_INTRO =
  "NSS - National Service Scheme, with the motto 'NOT ME BUT YOU', is an extension of activities in the higher education system to orient student youth towards community service while they study in educational institutions. It is implemented by the Ministry of Youth Affairs and Sports, Government of India. The primary objective of NSS is to develop the personality and character of student youth through voluntary community service. EDUCATION THROUGH SERVICE is the purpose of NSS. Its aim is to provide young students with hands-on experience in delivering community service.";

const FONT = "Times New Roman";
const PDF_MARGIN = 20;
const PDF_BOTTOM = 20;

function cleanDocument(value) {
  return String(value || "")
    .replace(/```[a-zA-Z]*\n?/g, "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/__(.*?)__/g, "$1")
    .replace(/(?<!\*)\*(?!\s)(.*?)(?<!\s)\*(?!\*)/g, "$1")
    .replace(/^#{1,6}\s*/gm, "")
    .trim();
}

function formatDate(value) {
  if (!value) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split("-");
    return `${day}-${month}-${year}`;
  }
  return value;
}

function getDocumentDate(answers) {
  return formatDate(answers.date || "");
}

function getDocumentTitle(selectedDocument, answers) {
  return answers.activityTitle || answers.meetingTitle || answers.activity ||
    selectedDocument?.label || "NSS Document";
}

function getFileName(selectedDocument, answers) {
  return String(getDocumentTitle(selectedDocument, answers))
    .trim()
    .replace(/[^a-z0-9-_]/gi, "_")
    .replace(/_+/g, "_") || "NSS_Document";
}

function isStandaloneHeading(text) {
  return text.endsWith(":") ||
    (/^[A-Z][A-Z0-9\s&(),./'-]{2,}$/.test(text) && text.length < 90);
}

function classifyBlock(text) {
  if (isStandaloneHeading(text)) return "heading";
  if (/^[-•*]\s+/.test(text) || /^\d+[.)]\s+/.test(text)) return "list";
  return "paragraph";
}

function parseDocumentBlocks(value) {
  const lines = cleanDocument(value).replace(/\r\n/g, "\n").split("\n");
  const blocks = [];
  let current = [];

  const flush = () => {
    const text = current.join(" ").replace(/\s+/g, " ").trim();
    if (text) blocks.push({ text, type: classifyBlock(text) });
    current = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (!line) {
      flush();
      continue;
    }

    if (
      isStandaloneHeading(line) ||
      /^[-•*]\s+/.test(line) ||
      /^\d+[.)]\s+/.test(line)
    ) {
      flush();
      blocks.push({ text: line, type: classifyBlock(line) });
    } else {
      current.push(line);
    }
  }

  flush();
  return blocks;
}

async function loadImageBytes(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Unable to load image: ${path}`);
  return new Uint8Array(await response.arrayBuffer());
}

async function loadImageDataUrl(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Unable to load image: ${path}`);

  const blob = await response.blob();

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error(`Unable to read image: ${path}`));
    reader.readAsDataURL(blob);
  });
}

async function createFadedWatermark(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Unable to load watermark: ${path}`);

  const blob = await response.blob();
  const image = await createImageBitmap(blob);
  const canvas = document.createElement("canvas");

  canvas.width = image.width;
  canvas.height = image.height;

  const context = canvas.getContext("2d");

  if (!context) {
    image.close?.();
    throw new Error("Unable to create watermark.");
  }

  context.clearRect(0, 0, canvas.width, canvas.height);
  context.globalAlpha = 0.075;
  context.drawImage(image, 0, 0);
  image.close?.();

  return canvas.toDataURL("image/png");
}

function dataUrlToBytes(dataUrl) {
  const base64 = dataUrl.split(",")[1];
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);

  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }

  return bytes;
}

async function loadNSSDocumentImages() {
  const universityPath = "/RGUKT%20Logo.png";
  const nssLogoPath = "/nsslogo.png";
  const watermarkPath = "/images/nss-emblem.png";

  const [
    universityBytes,
    nssLogoBytes,
    universityDataUrl,
    nssLogoDataUrl,
    watermarkDataUrl
  ] = await Promise.all([
    loadImageBytes(universityPath),
    loadImageBytes(nssLogoPath),
    loadImageDataUrl(universityPath),
    loadImageDataUrl(nssLogoPath),
    createFadedWatermark(watermarkPath)
  ]);

  return {
    universityBytes,
    nssLogoBytes,
    universityDataUrl,
    nssLogoDataUrl,
    watermarkDataUrl,
    watermarkBytes: dataUrlToBytes(watermarkDataUrl)
  };
}

async function loadPDFTinosFont(pdf) {
  const fonts = [
    ["Tinos-Regular.ttf", "normal"],
    ["Tinos-Bold.ttf", "bold"],
    ["Tinos-Italic.ttf", "italic"],
    ["Tinos-BoldItalic.ttf", "bolditalic"]
  ];

  for (const [file, style] of fonts) {
    const response = await fetch(`/fonts/${file}`);
    if (!response.ok) throw new Error(`Unable to load font: ${file}`);

    const bytes = new Uint8Array(await response.arrayBuffer());
    let binary = "";

    bytes.forEach((byte) => {
      binary += String.fromCharCode(byte);
    });

    pdf.addFileToVFS(file, btoa(binary));
    pdf.addFont(file, "Tinos", style);
  }
}

/* ---------------- PDF LAYOUT ---------------- */

function addPDFWatermark(pdf, images) {
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const properties = pdf.getImageProperties(images.watermarkDataUrl);

  const maxWidth = 150;
  const maxHeight = 85;
  const ratio = Math.min(
    maxWidth / properties.width,
    maxHeight / properties.height
  );

  const width = properties.width * ratio;
  const height = properties.height * ratio;

  pdf.addImage(
    images.watermarkDataUrl,
    "PNG",
    (pageWidth - width) / 2,
    (pageHeight - height) / 2,
    width,
    height
  );
}

function addPDFInstitutionalHeader(pdf, images, date) {
  const pageWidth = pdf.internal.pageSize.getWidth();

  pdf.addImage(images.universityDataUrl, "PNG", 15, 9, 22, 22);
  pdf.addImage(images.nssLogoDataUrl, "PNG", pageWidth - 42, 10, 27, 20.25);

  pdf.setFont("Tinos", "bold");
  pdf.setFontSize(11);
  pdf.text(
    "RAJIV GANDHI UNIVERSITY OF KNOWLEDGE TECHNOLOGIES",
    pageWidth / 2,
    17,
    { align: "center" }
  );

  pdf.setFont("Tinos", "normal");
  pdf.setFontSize(8);
  pdf.text(
    "Basar (Village & Mandal), Nirmal (District), Telangana State - 504107",
    pageWidth / 2,
    24,
    { align: "center" }
  );

  pdf.setLineWidth(0.5);
  pdf.line(15, 33, pageWidth - 15, 33);

  pdf.setFont("Tinos", "bold");
  pdf.setFontSize(13);
  pdf.text("NATIONAL SERVICE SCHEME", pageWidth / 2, 40, {
    align: "center"
  });

  pdf.setFontSize(10);
  pdf.text("- NOT ME BUT YOU -", pageWidth / 2, 46, {
    align: "center"
  });

  pdf.setFont("Tinos", "normal");
  pdf.setFontSize(9);
  pdf.text(`DATE: ${date || ""}`, pageWidth - 15, 55, {
    align: "right"
  });

  return 64;
}

function startPDFPage(pdf, images, date) {
  pdf.addPage();
  addPDFWatermark(pdf, images);
  return addPDFInstitutionalHeader(pdf, images, date);
}

/* ---------------- DOCX LAYOUT ---------------- */

function makeDocxImage(bytes, width, height) {
  return new ImageRun({
    data: bytes,
    transformation: { width, height }
  });
}

function createDocxWatermarkHeader(images) {
  const watermark = new ImageRun({
    data: images.watermarkBytes,
    transformation: {
      width: 480,
      height: 270
    },
    floating: {
      horizontalPosition: {
        relative: HorizontalPositionRelativeFrom.PAGE,
        align: HorizontalPositionAlign.CENTER
      },
      verticalPosition: {
        relative: VerticalPositionRelativeFrom.PAGE,
        align: VerticalPositionAlign.CENTER
      },
      wrap: {
        type: TextWrappingType.NONE
      },
      behindDocument: true,
      allowOverlap: true
    }
  });

  return new DocxHeader({
    children: [
      new Paragraph({
        children: [watermark]
      })
    ]
  });
}

function createDocxHeader(images, date) {
  const noBorder = {
    style: BorderStyle.NONE,
    size: 0,
    color: "FFFFFF"
  };

  const cellBorders = {
    top: noBorder,
    bottom: noBorder,
    left: noBorder,
    right: noBorder
  };

  const logoCell = (bytes, width, height) => new TableCell({
    width: { size: 15, type: WidthType.PERCENTAGE },
    verticalAlign: "center",
    borders: cellBorders,
    children: [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [makeDocxImage(bytes, width, height)]
      })
    ]
  });

  const centerCell = new TableCell({
    width: { size: 70, type: WidthType.PERCENTAGE },
    verticalAlign: "center",
    borders: cellBorders,
    children: [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [
          new TextRun({
            text: "RAJIV GANDHI UNIVERSITY OF KNOWLEDGE TECHNOLOGIES",
            bold: true,
            size: 19,
            font: FONT
          })
        ]
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [
          new TextRun({
            text: "Basar (Village & Mandal), Nirmal (District), Telangana State - 504107",
            size: 14,
            font: FONT
          })
        ]
      })
    ]
  });

  return [
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      columnWidths: [1500, 6360, 1500],
      rows: [
        new TableRow({
          children: [
            logoCell(images.universityBytes, 68, 68),
            centerCell,
            logoCell(images.nssLogoBytes, 76, 57)
          ]
        })
      ]
    }),

    new Paragraph({
      border: {
        bottom: {
          color: "000000",
          space: 5,
          style: BorderStyle.SINGLE,
          size: 8
        }
      },
      spacing: { after: 100 },
      children: []
    }),

    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          text: "NATIONAL SERVICE SCHEME",
          bold: true,
          size: 25,
          font: FONT
        })
      ]
    }),

    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 100 },
      children: [
        new TextRun({
          text: "- NOT ME BUT YOU -",
          bold: true,
          size: 19,
          font: FONT
        })
      ]
    }),

    new Paragraph({
      alignment: AlignmentType.RIGHT,
      spacing: { after: 180 },
      children: [
        new TextRun({
          text: `DATE: ${date || ""}`,
          size: 18,
          font: FONT
        })
      ]
    })
  ];
}

/* ---------------- PDF CONTENT ---------------- */

function addPDFContent(pdf, text, images, startY, date) {
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const usableWidth = pageWidth - PDF_MARGIN * 2;

  const blocks = parseDocumentBlocks(text);
  let y = startY;

  for (const block of blocks) {
    const heading = block.type === "heading";
    const list = block.type === "list";

    pdf.setFont("Tinos", heading ? "bold" : "normal");
    pdf.setFontSize(heading ? 11 : 10);

    const lines = pdf.splitTextToSize(
      block.text,
      usableWidth - (list ? 3 : 0)
    );

    const lineHeight = heading ? 6.2 : 5.5;

    for (const line of lines) {
      if (y + lineHeight > pageHeight - PDF_BOTTOM) {
        y = startPDFPage(pdf, images, date);
        pdf.setFont("Tinos", heading ? "bold" : "normal");
        pdf.setFontSize(heading ? 11 : 10);
      }

      pdf.text(line, PDF_MARGIN + (list ? 2 : 0), y);
      y += lineHeight;
    }

    y += heading ? 3 : 2;
  }

  return y;
}

function addPDFActivityPhotos(pdf, photos, startY, images, date) {
  if (!photos.length) return;

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();

  const margin = 20;
  const columnGap = 8;
  const columnWidth = (pageWidth - margin * 2 - columnGap) / 2;
  const maxImageWidth = columnWidth - 4;
  const maxImageHeight = 55;
  const rowHeight = 65;

  let y = startY + 8;

  if (y + 12 > pageHeight - PDF_BOTTOM) {
    y = startPDFPage(pdf, images, date);
  }

  pdf.setFont("Tinos", "bold");
  pdf.setFontSize(12);
  pdf.text("SOME GLIMPSES OF THE ACTIVITY", pageWidth / 2, y, {
    align: "center"
  });

  y += 9;

  photos.forEach((photo, index) => {
    const column = index % 2;

    if (column === 0 && y + rowHeight > pageHeight - PDF_BOTTOM) {
      y = startPDFPage(pdf, images, date);

      pdf.setFont("Tinos", "bold");
      pdf.setFontSize(12);
      pdf.text(
        "SOME GLIMPSES OF THE ACTIVITY (CONTINUED)",
        pageWidth / 2,
        y,
        { align: "center" }
      );

      y += 9;
    }

    const ratio = Math.min(
      maxImageWidth / photo.width,
      maxImageHeight / photo.height
    );

    const width = photo.width * ratio;
    const height = photo.height * ratio;

    const x =
      margin +
      column * (columnWidth + columnGap) +
      (columnWidth - width) / 2;

    pdf.addImage(photo.dataUrl, "PNG", x, y, width, height);

    if (column === 1 || index === photos.length - 1) {
      y += rowHeight;
    }
  });
}

async function convertPhotoToPNG(file) {
  const bitmap = await createImageBitmap(file);

  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;

  const context = canvas.getContext("2d");

  if (!context) {
    bitmap.close?.();
    throw new Error("Unable to process the selected photograph.");
  }

  context.drawImage(bitmap, 0, 0);
  bitmap.close?.();

  return {
    dataUrl: canvas.toDataURL("image/png"),
    width: canvas.width,
    height: canvas.height
  };
}

function shouldIgnoreExportLine(text) {
  const upper = text.trim().toUpperCase();

  return [
    "RAJIV GANDHI UNIVERSITY OF KNOWLEDGE TECHNOLOGIES",
    "BASAR, TELANGANA",
    "NATIONAL SERVICE SCHEME",
    "MOTTO: NOT ME BUT YOU",
    "NOT ME BUT YOU",
    "ACTIVITY REPORT"
  ].includes(upper) || /^DATE\s*:/i.test(text.trim());
}

function makeDocxContentParagraph(block) {
  const heading = block.type === "heading";
  const list = block.type === "list";

  return new Paragraph({
    heading: heading ? HeadingLevel.HEADING_2 : undefined,
    alignment: heading ? AlignmentType.LEFT : AlignmentType.JUSTIFIED,
    indent: list ? { left: 360 } : undefined,
    spacing: {
      before: heading ? 180 : 0,
      after: heading ? 90 : 140,
      line: 300
    },
    children: [
      new TextRun({
        text: block.text,
        bold: heading,
        size: heading ? 22 : 20,
        font: FONT
      })
    ]
  });
}

/* ---------------- MAIN COMPONENT ---------------- */

export default function Documentation() {
  const navigate = useNavigate();

  const [selectedType, setSelectedType] = useState("");
  const [answers, setAnswers] = useState({});
  const [generatedDocument, setGeneratedDocument] = useState("");
  const [activityPhotos, setActivityPhotos] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const selectedDocument = documentTypes.find(
    (item) => item.value === selectedType
  );

  function chooseType(type) {
    setSelectedType(type);
    setAnswers({});
    setGeneratedDocument("");
    setActivityPhotos([]);
    setError("");
    setSuccess("");
  }

  function updateAnswer(name, value) {
    setAnswers((previous) => ({
      ...previous,
      [name]: value
    }));
  }

  async function handleActivityPhotoUpload(event) {
    const files = Array.from(event.target.files || []);

    if (!files.length) return;

    setError("");
    setSuccess("");

    const validPhotos = [];

    for (const file of files) {
      if (!file.type.startsWith("image/")) {
        setError(`${file.name} is not a valid image.`);
        continue;
      }

      if (file.size > 5 * 1024 * 1024) {
        setError(`${file.name} exceeds the 5 MB size limit.`);
        continue;
      }

      try {
        const converted = await convertPhotoToPNG(file);

        validPhotos.push({
          id: `${Date.now()}-${Math.random()}`,
          name: file.name,
          dataUrl: converted.dataUrl,
          width: converted.width,
          height: converted.height
        });
      } catch (err) {
        setError(`Unable to process ${file.name}: ${err.message}`);
      }
    }

    setActivityPhotos((previous) => [...previous, ...validPhotos]);
    event.target.value = "";
  }

  function removeActivityPhoto(id) {
    setActivityPhotos((previous) =>
      previous.filter((photo) => photo.id !== id)
    );
  }

  /* ---------------- API REQUEST ---------------- */

  async function requestGeneratedDocument() {
    const csrfResponse = await apiFetch("/api/auth/csrf");

    if (!csrfResponse.ok) {
      throw new Error("Unable to obtain security token. Please log in again.");
    }

    const csrfData = await csrfResponse.json();

    if (!csrfData.token) {
      throw new Error("Security token is missing. Refresh and try again.");
    }

    const response = await apiFetch("/api/documentation/generate", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-XSRF-TOKEN": csrfData.token
      },
      body: JSON.stringify({
        documentType: selectedType,
        answers
      })
    });

    // Read the response body once. This also handles empty or non-JSON
    // responses without throwing "Unexpected end of JSON input".
    const responseText = await response.text();
    let data = {};

    if (responseText.trim()) {
      try {
        data = JSON.parse(responseText);
      } catch {
        data = { message: responseText };
      }
    }

    if (!response.ok) {
      const message =
        data.detail ||
        data.message ||
        data.error ||
        `Document generation failed (HTTP ${response.status}).`;

      throw new Error(message);
    }

    const documentText =
      data.document ||
      data.generatedDocument ||
      data.content ||
      "";

    if (!String(documentText).trim()) {
      throw new Error(
        data.message || "The AI returned an empty document. Please try again."
      );
    }

    return cleanDocument(documentText);
  }

  async function generateDocument(event) {
    if (event) event.preventDefault();

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const result = await requestGeneratedDocument();
      setGeneratedDocument(result);
      setSuccess("Document generated successfully. Review it before official use.");
    } catch (err) {
      console.error("Document generation error:", err);
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function regenerateDocument() {
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const result = await requestGeneratedDocument();
      setGeneratedDocument(result);
      setSuccess("Document regenerated successfully.");
    } catch (err) {
      console.error("Document regeneration error:", err);
      setError(err.message || "Regeneration failed.");
    } finally {
      setLoading(false);
    }
  }

  function resetDocument() {
    setGeneratedDocument("");
    setSuccess("");
    setError("");
  }

  async function copyDocument() {
    try {
      await navigator.clipboard.writeText(generatedDocument);
      setSuccess("Document copied to clipboard.");
      setError("");
    } catch {
      setError("Unable to copy. Please copy the text manually.");
    }
  }

  /* ---------------- PDF DOWNLOAD ---------------- */

  async function downloadPDF() {
    if (!generatedDocument.trim()) {
      setError("There is no document to download.");
      return;
    }

    try {
      setError("");
      setSuccess("");

      const images = await loadNSSDocumentImages();

      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4"
      });

      await loadPDFTinosFont(pdf);

      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const date = getDocumentDate(answers);

      addPDFWatermark(pdf, images);

      let y = addPDFInstitutionalHeader(pdf, images, date);

      pdf.setFont("Tinos", "bold");
      pdf.setFontSize(14);

      pdf.text(
        (selectedDocument?.label || "NSS DOCUMENT").toUpperCase(),
        pageWidth / 2,
        y,
        { align: "center" }
      );

      y += 12;

      if (selectedType === "ACTIVITY_REPORT") {
        pdf.setFont("Tinos", "normal");
        pdf.setFontSize(9);

        const introLines = pdf.splitTextToSize(
          NSS_INTRO,
          pageWidth - 40
        );

        for (const line of introLines) {
          if (y + 5 > pageHeight - PDF_BOTTOM) {
            y = startPDFPage(pdf, images, date);
            pdf.setFont("Tinos", "normal");
            pdf.setFontSize(9);
          }

          pdf.text(line, PDF_MARGIN, y);
          y += 5;
        }

        y += 5;
      }

      y = addPDFContent(pdf, generatedDocument, images, y, date);

      if (selectedType === "ACTIVITY_REPORT" && activityPhotos.length) {
        addPDFActivityPhotos(pdf, activityPhotos, y, images, date);
      }

      const totalPages = pdf.internal.getNumberOfPages();

      for (let page = 1; page <= totalPages; page++) {
        pdf.setPage(page);
        pdf.setFont("Tinos", "normal");
        pdf.setFontSize(8);

        pdf.text(
          `Page ${page} of ${totalPages}`,
          pageWidth / 2,
          pageHeight - 8,
          { align: "center" }
        );
      }

      pdf.save(`${getFileName(selectedDocument, answers)}.pdf`);

      setSuccess("PDF downloaded successfully.");
      setError("");
    } catch (err) {
      console.error("PDF export error:", err);
      setError("PDF creation failed: " + (err.message || "Unknown error"));
    }
  }

  /* ---------------- DOCX DOWNLOAD ---------------- */

  async function downloadDOCX() {
    if (!generatedDocument.trim()) {
      setError("There is no document to download.");
      return;
    }

    try {
      setError("");
      setSuccess("");

      const images = await loadNSSDocumentImages();
      const date = getDocumentDate(answers);

      const children = createDocxHeader(images, date);
      const title = selectedDocument?.label || "NSS DOCUMENT";

      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 200, after: 220 },
          children: [
            new TextRun({
              text: title.toUpperCase(),
              bold: true,
              size: 28,
              font: FONT
            })
          ]
        })
      );

      if (selectedType === "ACTIVITY_REPORT") {
        children.push(
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            spacing: { after: 220, line: 300 },
            children: [
              new TextRun({
                text: NSS_INTRO,
                size: 20,
                font: FONT
              })
            ]
          })
        );
      }

      const blocks = parseDocumentBlocks(generatedDocument)
        .filter((block) => !shouldIgnoreExportLine(block.text));

      blocks.forEach((block) => {
        children.push(makeDocxContentParagraph(block));
      });

      if (selectedType === "ACTIVITY_REPORT" && activityPhotos.length) {
        children.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 300, after: 200 },
            children: [
              new TextRun({
                text: "SOME GLIMPSES OF THE ACTIVITY",
                bold: true,
                size: 22,
                font: FONT
              })
            ]
          })
        );

        for (const photo of activityPhotos) {
          const response = await fetch(photo.dataUrl);
          const bytes = new Uint8Array(await response.arrayBuffer());

          const ratio = Math.min(
            450 / photo.width,
            300 / photo.height
          );

          children.push(
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { before: 100, after: 200 },
              children: [
                new ImageRun({
                  data: bytes,
                  transformation: {
                    width: Math.round(photo.width * ratio),
                    height: Math.round(photo.height * ratio)
                  }
                })
              ]
            })
          );
        }
      }

      const wordDocument = new Document({
        styles: {
          default: {
            document: {
              run: {
                font: FONT,
                size: 20
              },
              paragraph: {
                spacing: {
                  line: 300,
                  after: 120
                }
              }
            }
          }
        },
        sections: [
          {
            properties: {
              page: {
                size: {
                  width: 11906,
                  height: 16838
                },
                margin: {
                  top: 900,
                  right: 850,
                  bottom: 850,
                  left: 850
                }
              }
            },
            headers: {
              default: createDocxWatermarkHeader(images)
            },
            children
          }
        ]
      });

      const blob = await Packer.toBlob(wordDocument);
      const url = URL.createObjectURL(blob);

      const link = window.document.createElement("a");
      link.href = url;
      link.download = `${getFileName(selectedDocument, answers)}.docx`;

      window.document.body.appendChild(link);
      link.click();
      link.remove();

      window.setTimeout(() => URL.revokeObjectURL(url), 1000);

      setSuccess("Word document downloaded successfully.");
      setError("");
    } catch (err) {
      console.error("DOCX export error:", err);
      setError("Unable to create Word document: " + (err.message || "Unknown error"));
    }
  }

  /* ---------------- USER INTERFACE ---------------- */

  return (
    <>
      <Header />

      <main className="documentation-page">
        <div className="documentation-main">
          <button
            type="button"
            className="documentation-back-button"
            onClick={() => navigate("/dashboard")}
          >
            ← Back to Dashboard
          </button>

          <header className="documentation-header">
            <div>
              <h1>AI Documentation Centre</h1>
              <p>
                Create formal NSS documents using a simple questionnaire.
                Let AI handle the drafting.
              </p>
            </div>

            <span className="ai-status">Local AI Assistant</span>
          </header>

          {!generatedDocument ? (
            <>
              <section className="documentation-panel">
                <h2>1. Select document type</h2>
                <p>Choose the document you want to prepare.</p>

                <div className="documentation-types">
                  {documentTypes.map((type) => (
                    <button
                      type="button"
                      key={type.value}
                      className={`documentation-type ${
                        selectedType === type.value ? "selected" : ""
                      }`}
                      onClick={() => chooseType(type.value)}
                    >
                      <strong>{type.label}</strong>
                      <span>{type.description}</span>
                    </button>
                  ))}
                </div>
              </section>

              {selectedDocument && (
                <section className="documentation-panel">
                  <h2>2. Complete the questionnaire</h2>

                  <p>
                    Provide the available details. The AI will prepare your{" "}
                    {selectedDocument.label.toLowerCase()}.
                  </p>

                  <form
                    onSubmit={generateDocument}
                    className="documentation-form"
                  >
                    {questionnaires[selectedType].map((field) => (
                      <div className="documentation-field" key={field.name}>
                        <label htmlFor={field.name}>
                          {field.label}
                          {field.required && (
                            <span className="required-mark"> *</span>
                          )}
                        </label>

                        {field.multiline ? (
                          <textarea
                            id={field.name}
                            value={answers[field.name] || ""}
                            onChange={(event) =>
                              updateAnswer(field.name, event.target.value)
                            }
                            placeholder={field.placeholder || "Enter details here..."}
                            required={field.required}
                            rows={4}
                          />
                        ) : (
                          <input
                            id={field.name}
                            type={field.type || "text"}
                            value={answers[field.name] || ""}
                            onChange={(event) =>
                              updateAnswer(field.name, event.target.value)
                            }
                            placeholder={field.placeholder || ""}
                            required={field.required}
                          />
                        )}
                      </div>
                    ))}

                    {selectedType === "ACTIVITY_REPORT" && (
                      <div className="documentation-field">
                        <label htmlFor="activity-photos">
                          Activity photographs
                        </label>

                        <p className="documentation-note">
                          Upload multiple activity photographs. Maximum size:
                          5 MB per image.
                        </p>

                        <input
                          id="activity-photos"
                          type="file"
                          accept="image/*"
                          multiple
                          onChange={handleActivityPhotoUpload}
                        />

                        {activityPhotos.length > 0 && (
                          <div className="activity-photo-previews">
                            {activityPhotos.map((photo) => (
                              <div
                                className="activity-photo-preview"
                                key={photo.id}
                              >
                                <img src={photo.dataUrl} alt={photo.name} />
                                <p>{photo.name}</p>

                                <button
                                  type="button"
                                  onClick={() => removeActivityPhoto(photo.id)}
                                >
                                  Remove
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {error && (
                      <p className="documentation-error">{error}</p>
                    )}

                    <button
                      type="submit"
                      className="documentation-generate"
                      disabled={loading}
                    >
                      {loading
                        ? "AI is preparing your document..."
                        : "Generate Formal Document"}
                    </button>

                    <p className="documentation-note">
                      The AI uses the information you provide. Review the
                      generated output before using it officially.
                    </p>
                  </form>
                </section>
              )}
            </>
          ) : (
            <section className="documentation-panel">
              <div className="generated-heading">
                <div>
                  <h2>3. Review your generated document</h2>
                  <p>{selectedDocument?.label}</p>
                </div>

                <span className="generated-label">Generated</span>
              </div>

              {success && (
                <p className="documentation-success">{success}</p>
              )}

              {error && (
                <p className="documentation-error">{error}</p>
              )}

              <textarea
                className="generated-document-editor"
                value={generatedDocument}
                onChange={(event) =>
                  setGeneratedDocument(event.target.value)
                }
                spellCheck="true"
                aria-label="Edit generated NSS document"
              />

              {selectedType === "ACTIVITY_REPORT" &&
                activityPhotos.length > 0 && (
                  <p className="documentation-note">
                    {activityPhotos.length} activity photograph(s) will be
                    included in your PDF and Word document.
                  </p>
                )}

              <div className="generated-actions">
                <button
                  type="button"
                  onClick={copyDocument}
                  disabled={loading}
                >
                  Copy Document
                </button>

                <button
                  type="button"
                  onClick={downloadPDF}
                  disabled={loading}
                >
                  Download PDF
                </button>

                <button
                  type="button"
                  onClick={downloadDOCX}
                  disabled={loading}
                >
                  Download DOCX
                </button>

                <button
                  type="button"
                  onClick={resetDocument}
                  disabled={loading}
                >
                  Edit Questionnaire
                </button>

                <button
                  type="button"
                  onClick={regenerateDocument}
                  disabled={loading}
                >
                  {loading ? "Regenerating..." : "Regenerate"}
                </button>
              </div>

              <p className="documentation-note">
                Review all names, dates, participant counts, attendance
                records and financial details before submitting this
                document officially.
              </p>
            </section>
          )}
        </div>
      </main>

      <Footer />
    </>
  );
}
