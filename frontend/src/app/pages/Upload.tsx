import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router";
import {
  Upload as UploadIcon,
  Camera,
  Image as ImageIcon,
  Sparkles,
  CheckCircle,
  X,
} from "lucide-react";
import { useTranslation } from "react-i18next";

export function Upload() {
  const { t } = useTranslation();
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [showWebcam, setShowWebcam] = useState(false);
  const webcamRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const navigate = useNavigate();
  const [fields, setFields] = useState<{ id: string; name: string }[]>([]);
  const [selectedFieldId, setSelectedFieldId] = useState("field-a");

  useEffect(() => {
    fetch("http://localhost:3000/api/fields")
      .then(r => r.json())
      .then((data: any[]) => {
        if (Array.isArray(data) && data.length > 0) {
          setFields(data.map((f: any) => ({ id: f.id, name: f.name })));
          setSelectedFieldId(data[0].id);
        }
      })
      .catch(() => {});
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setSelectedImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      setSelectedFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setSelectedImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const openWebcam = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      streamRef.current = stream;
      setShowWebcam(true);
      setTimeout(() => {
        if (webcamRef.current) webcamRef.current.srcObject = stream;
      }, 100);
    } catch {
      alert(t("upload.analysisFailed"));
    }
  };

  const captureWebcam = () => {
    if (!webcamRef.current) return;
    const canvas = document.createElement("canvas");
    const video = webcamRef.current;
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0);
    canvas.toBlob((blob) => {
      if (!blob) return;
      const file = new File([blob], `capture-${Date.now()}.png`, { type: "image/png" });
      setSelectedFile(file);
      setSelectedImage(canvas.toDataURL("image/png"));
      closeWebcam();
    }, "image/png");
  };

  const closeWebcam = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setShowWebcam(false);
  };

  const handleAnalyze = async () => {
    if (!selectedFile) {
      alert(t("upload.pleaseSelectImage"));
      return;
    }
    try {
      const formData = new FormData();
      formData.append("image", selectedFile);
      formData.append("fieldId", selectedFieldId);
      const response = await fetch("http://localhost:3000/api/predict", {
        method: "POST",
        body: formData,
      });
      const result = await response.json();
      navigate("/result", {
        state: {
          id: result.id,
          disease: result.disease,
          confidence: result.confidence,
          image: selectedImage,
          analysisId: result.analysisId,
          diseaseInfo: result.diseaseInfo,
        },
      });
    } catch (error) {
      console.error(error);
      alert(t("upload.analysisFailed"));
    }
  };

  return (
    <div className="p-4 lg:p-8 bg-background min-h-screen">
      <div className="max-w-6xl mx-auto">
        <div className="mb-6">
          <h1 className="text-2xl lg:text-3xl text-foreground font-semibold mb-2">
            {t("upload.title")}
          </h1>
          <p className="text-muted-foreground">
            {t("upload.subtitle")}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-card p-6 rounded-xl border border-border shadow-sm">
            <h3 className="text-foreground font-semibold mb-4">{t("upload.selectImage")}</h3>

            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-xl p-12 text-center transition-all ${
                isDragging
                  ? "border-primary bg-primary/5 scale-[1.02]"
                  : "border-border hover:border-primary/50 hover:bg-muted/50"
              }`}
            >
              <div className="flex flex-col items-center gap-4">
                <div className="w-20 h-20 bg-primary/10 rounded-2xl flex items-center justify-center">
                  <UploadIcon className="w-10 h-10 text-primary" />
                </div>
                <div>
                  <p className="text-foreground font-medium mb-2 text-lg">
                    {t("upload.dragDrop")}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {t("upload.supports")}
                  </p>
                </div>
                <div className="flex items-center gap-4 w-full">
                  <div className="flex-1 h-px bg-border" />
                  <span className="text-sm text-muted-foreground">{t("upload.or")}</span>
                  <div className="flex-1 h-px bg-border" />
                </div>
                <label className="cursor-pointer">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <span className="inline-flex items-center gap-2 px-6 py-3 bg-primary text-primary-foreground rounded-xl hover:bg-primary/90 transition-all shadow-md hover:shadow-lg font-medium">
                    <ImageIcon className="w-5 h-5" />
                    {t("upload.browseFiles")}
                  </span>
                </label>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-4">
              <button
                onClick={openWebcam}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 bg-secondary text-secondary-foreground rounded-xl hover:bg-secondary/90 transition-all shadow-sm font-medium"
              >
                <Camera className="w-5 h-5" />
                {t("upload.capturePhoto")}
              </button>
              <button
                onClick={() => {
                  setSelectedImage(null);
                  setSelectedFile(null);
                }}
                disabled={!selectedImage}
                className="px-4 py-3 bg-muted text-foreground rounded-xl hover:bg-muted/80 transition-all disabled:opacity-50 disabled:cursor-not-allowed font-medium"
              >
                {t("upload.clear")}
              </button>
            </div>

            {fields.length > 0 && (
              <div className="mt-4">
                <label className="block text-foreground mb-2 font-medium text-sm">{t("common.field")}</label>
                <select
                  value={selectedFieldId}
                  onChange={(e) => setSelectedFieldId(e.target.value)}
                  className="w-full px-4 py-3 bg-input-background border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary transition-all"
                >
                  {fields.map((f) => (
                    <option key={f.id} value={f.id}>{f.name}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="bg-card p-6 rounded-xl border border-border shadow-sm">
            <h3 className="text-foreground font-semibold mb-4">
              {t("upload.previewAnalysis")}
            </h3>

            {selectedImage ? (
              <div className="space-y-4">
                <div className="aspect-square rounded-xl overflow-hidden bg-muted border border-border">
                  <img
                    src={selectedImage}
                    alt="Preview"
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="p-4 bg-success/10 border border-success/20 rounded-xl">
                  <div className="flex items-center gap-2 text-success mb-2">
                    <CheckCircle className="w-5 h-5" />
                    <span className="font-medium">
                      {t("upload.imageReady")}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {t("upload.imageReadyDesc")}
                  </p>
                </div>

                <button
                  onClick={handleAnalyze}
                  className="w-full py-4 bg-primary text-primary-foreground rounded-xl hover:bg-primary/90 transition-all shadow-lg hover:shadow-xl flex items-center justify-center gap-2 font-medium text-lg"
                >
                  <Sparkles className="w-5 h-5" />
                  {t("upload.analyzeWithAI")}
                </button>
              </div>
            ) : (
              <div className="aspect-square rounded-xl border-2 border-dashed border-border flex items-center justify-center bg-muted/30">
                <div className="text-center p-8">
                  <div className="w-20 h-20 bg-muted rounded-2xl flex items-center justify-center mx-auto mb-4">
                    <ImageIcon className="w-10 h-10 text-muted-foreground" />
                  </div>
                  <p className="text-foreground font-medium mb-2">
                    {t("upload.noImageSelected")}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {t("upload.uploadToPreview")}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="mt-6 bg-gradient-to-br from-primary/5 to-accent/10 p-6 rounded-xl border border-primary/20">
          <h3 className="text-foreground font-semibold mb-4">
            {t("upload.tipsTitle")}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 bg-primary/20 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5">
                <CheckCircle className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-foreground font-medium mb-1">
                  {t("upload.goodLighting")}
                </p>
                <p className="text-sm text-muted-foreground">
                  {t("upload.goodLightingDesc")}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-8 h-8 bg-primary/20 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5">
                <CheckCircle className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-foreground font-medium mb-1">
                  {t("upload.closeUpShots")}
                </p>
                <p className="text-sm text-muted-foreground">
                  {t("upload.closeUpShotsDesc")}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-8 h-8 bg-primary/20 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5">
                <CheckCircle className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-foreground font-medium mb-1">
                  {t("upload.sharpFocus")}
                </p>
                <p className="text-sm text-muted-foreground">
                  {t("upload.sharpFocusDesc")}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-8 h-8 bg-primary/20 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5">
                <CheckCircle className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-foreground font-medium mb-1">
                  {t("upload.includeContext")}
                </p>
                <p className="text-sm text-muted-foreground">
                  {t("upload.includeContextDesc")}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {showWebcam && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-card rounded-xl overflow-hidden max-w-lg w-full">
            <div className="p-4 border-b border-border flex items-center justify-between">
              <h3 className="text-foreground font-semibold">{t("upload.capturePhoto")}</h3>
              <button onClick={closeWebcam} className="p-2 hover:bg-muted rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>
            <video ref={webcamRef} autoPlay playsInline className="w-full aspect-video bg-black" />
            <div className="p-4 flex gap-2 justify-center">
              <button
                onClick={captureWebcam}
                className="px-6 py-3 bg-primary text-primary-foreground rounded-xl hover:bg-primary/90 transition-all font-medium"
              >
                <Camera className="w-5 h-5 inline mr-2" />
                {t("upload.capturePhoto")}
              </button>
              <button
                onClick={closeWebcam}
                className="px-6 py-3 bg-muted text-foreground rounded-xl hover:bg-muted/80 transition-all font-medium"
              >
                {t("upload.clear")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
