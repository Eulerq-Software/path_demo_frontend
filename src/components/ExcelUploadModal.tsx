import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Download,
  FileSpreadsheet,
  Info,
  LoaderCircle,
  Upload,
  X,
} from "lucide-react";
import {
  DATASET_COLUMNS,
  TEMPLATE_DATASET,
  datasetTemplate,
} from "../utils/datasetImport";
import "../Styling/DatasetUpload.css";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onUpload: (file: File) => Promise<void>;
  onInvalid: () => void;
  isParsing?: boolean;
}
export default function ExcelUploadModal({
  isOpen,
  onClose,
  onUpload,
  onInvalid,
  isParsing = false,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [guide, setGuide] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const [templateError, setTemplateError] = useState("");
  const loading = useRef(false);
  useEffect(() => {
    if (isOpen) {
      setError("");
      setGuide(false);
      dialog.current?.showModal();
    } else dialog.current?.close();
  }, [isOpen]);
  async function load(files: FileList | null) {
    if (loading.current || !files?.length) return;
    setError("");
    onInvalid();
    if (files.length !== 1) {
      setError(
        "Please upload one file containing the depot, riders and orders.",
      );
      return;
    }
    loading.current = true;
    try {
      await onUpload(files[0]);
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Could not read the file.",
      );
    } finally {
      loading.current = false;
    }
  }
  function download(format: "xlsx" | "csv" | "json") {
    setTemplateError("");
    try {
      const url = URL.createObjectURL(datasetTemplate(format));
      const link = document.createElement("a");
      link.href = url;
      link.download = `path-dataset-template.${format}`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setTemplateError("Could not create the template. Please try again.");
    }
  }
  return createPortal(
    <dialog
      ref={dialog}
      className="path-upload-dialog"
      aria-labelledby="path-upload-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!isParsing) onClose();
      }}
    >
      <div className="path-upload-header">
        <h2 id="path-upload-title">
          {guide ? "How uploads work" : "Upload routing data"}
        </h2>
        {!guide && (
          <button
            className="path-upload-button path-upload-guide"
            onClick={() => setGuide(true)}
          >
            <Info size={16} /> Upload guide
          </button>
        )}
        <button
          className="path-upload-button"
          aria-label="Close upload"
          disabled={isParsing}
          onClick={onClose}
        >
          <X size={18} />
        </button>
      </div>
      {guide ? (
        <div className="path-upload-guide-body">
          <ol>
            <li>
              <strong>Prepare your file</strong>
              <p>
                Download a template and replace its sample rows. Keep the field
                names unchanged.
              </p>
            </li>
            <li>
              <strong>Upload and review</strong>
              <p>
                Choose or drop one file, up to 5 MB. Review the verified
                filename and counts in the sidebar.
              </p>
            </li>
            <li>
              <strong>Compare solvers</strong>
              <p>
                Click Optimize. All three solvers receive the same uploaded
                locations and order weights.
              </p>
            </li>
          </ol>
          <section>
            <h3>What your dataset must include</h3>
            <p>
              <strong>One depot:</strong> id, lat, lon. Every route starts and
              ends here.
            </p>
            <p>
              <strong>1–50 riders:</strong> unique id and capacity in kg
              (greater than 0, up to 1,000).
            </p>
            <p>
              <strong>1–500 orders:</strong> unique id, lat, lon and demand in
              kg (greater than 0, up to 1,000).
            </p>
            <p>
              Coordinates must be inside Bengaluru: latitude 12.7–13.2,
              longitude 77.4–77.8. Use decimal numbers and plain Excel values;
              formulas and cell errors are rejected. IDs may be text or numbers,
              up to 100 characters.
            </p>
            <p>
              Every order must fit a rider. For Route Optimization, total demand
              must fit the uploaded fleet.
            </p>
          </section>
          <section>
            <h3>Minimum Riders</h3>
            <p>
              The uploaded depot, pickup coordinates and weights are used.
              Uploaded rider counts and capacities do not constrain fleet
              sizing: choose the shared capacity and available time in the
              sidebar. The solver determines the riders required.
            </p>
          </section>
          <details open>
            <summary>Excel (.xlsx) — three sheets</summary>
            <p>
              Use sheets named <strong>Depot</strong>, <strong>Riders</strong>{" "}
              and <strong>Orders</strong>, with headers in row 1.
            </p>
            <pre>
              Depot: id | lat | lon{"\n"}Riders: id | capacity{"\n"}Orders: id |
              lat | lon | demand
            </pre>
          </details>
          <details>
            <summary>CSV — one table with a type column</summary>
            <p>
              Use type depot, rider or order. Leave non-applicable fields blank.
              Use UTF-8 comma-separated CSV.
            </p>
            <pre>
              {DATASET_COLUMNS.join(",")}
              {"\n"}depot,DEPOT,12.9716,77.5946,,{"\n"}rider,R001,,,20,{"\n"}
              order,O001,12.975,77.595,,2
            </pre>
          </details>
          <details>
            <summary>JSON — depot object, riders and orders arrays</summary>
            <pre>{JSON.stringify(TEMPLATE_DATASET, null, 2)}</pre>
          </details>
          <p>
            Path uses a shared depot and pickup weights. Flux fields such as
            drop-offs, existing assignments and preparation times are not part
            of this dataset format.
          </p>
          <button
            className="path-upload-button path-upload-primary"
            onClick={() => setGuide(false)}
          >
            Back to upload
          </button>
        </div>
      ) : (
        <>
          <p className="path-upload-intro">
            Include the depot, riders and pickup orders in one file. Verified
            data replaces randomly generated points for all three solvers.
          </p>
          <label
            className={`path-upload-dropzone ${dragging ? "is-dragging" : ""} ${isParsing ? "is-busy" : ""}`}
            onDragOver={(event) => {
              event.preventDefault();
              if (!isParsing) setDragging(true);
            }}
            onDragLeave={(event) => {
              if (
                !event.currentTarget.contains(
                  event.relatedTarget as globalThis.Node | null,
                )
              )
                setDragging(false);
            }}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              if (!isParsing) void load(event.dataTransfer.files);
            }}
          >
            <span className="path-upload-icon">
              {isParsing ? (
                <LoaderCircle size={26} className="animate-spin" />
              ) : (
                <Upload size={26} />
              )}
            </span>
            <strong>
              {isParsing
                ? "Validating your dataset…"
                : "Drop your dataset here"}
            </strong>
            <span>
              or <u>browse files</u>
            </span>
            <small>XLSX, CSV or JSON · Up to 5 MB · One file</small>
            <input
              type="file"
              accept=".xlsx,.csv,.json"
              aria-label="Choose routing dataset"
              disabled={isParsing}
              onChange={(event) => {
                void load(event.target.files);
                event.target.value = "";
              }}
            />
          </label>
          <section className="path-upload-templates">
            <FileSpreadsheet size={20} />
            <div>
              <strong>Need a starting point?</strong>
              <p>Download a template with required columns and sample data.</p>
              <div className="path-upload-formats">
                {(["xlsx", "csv", "json"] as const).map((format) => (
                  <button
                    key={format}
                    className="path-upload-button"
                    onClick={() => download(format)}
                  >
                    <Download size={14} />
                    {format.toUpperCase()}
                  </button>
                ))}
              </div>
              {templateError && <p role="alert">{templateError}</p>}
            </div>
          </section>
          {isParsing && (
            <p role="status" className="path-upload-status">
              Reading and validating data…
            </p>
          )}
          {error && (
            <div role="alert" className="path-upload-error">
              <strong>File verification failed</strong>
              <p>{error}</p>
              <small>
                Correct the file using a template, then upload it again.
                Optimization stays disabled until the data is valid.
              </small>
            </div>
          )}
          <p className="path-upload-footnote">
            A valid upload replaces the current points. Review the dataset
            summary, then click Optimize.
          </p>
        </>
      )}
    </dialog>,
    document.body,
  );
}
