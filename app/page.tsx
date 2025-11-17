'use client';

import { useState, useRef, useCallback } from 'react';
import imageCompression from 'browser-image-compression';
import ReactCrop, { Crop, PixelCrop } from 'react-image-crop';
import 'react-image-crop/dist/ReactCrop.css';

type OutputFormat = 'jpeg' | 'png' | 'webp';

export default function Home() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [processedUrl, setProcessedUrl] = useState<string>('');
  const [originalSize, setOriginalSize] = useState<number>(0);
  const [processedSize, setProcessedSize] = useState<number>(0);
  const [loading, setLoading] = useState(false);

  // Settings
  const [quality, setQuality] = useState(80);
  const [maxWidth, setMaxWidth] = useState(1920);
  const [maxHeight, setMaxHeight] = useState(1080);
  const [outputFormat, setOutputFormat] = useState<OutputFormat>('jpeg');
  const [maintainAspectRatio, setMaintainAspectRatio] = useState(true);

  // Cropping
  const [crop, setCrop] = useState<Crop>();
  const [completedCrop, setCompletedCrop] = useState<PixelCrop>();
  const [showCrop, setShowCrop] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setOriginalSize(file.size);
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);
      setProcessedUrl('');
      setProcessedSize(0);
      setShowCrop(false);
      setCrop(undefined);
      setCompletedCrop(undefined);
    }
  };

  const getCroppedImage = useCallback(async (): Promise<Blob | null> => {
    if (!completedCrop || !imgRef.current || !canvasRef.current) {
      return null;
    }

    const image = imgRef.current;
    const canvas = canvasRef.current;
    const crop = completedCrop;

    const scaleX = image.naturalWidth / image.width;
    const scaleY = image.naturalHeight / image.height;
    const ctx = canvas.getContext('2d');

    if (!ctx) return null;

    canvas.width = crop.width * scaleX;
    canvas.height = crop.height * scaleY;

    ctx.drawImage(
      image,
      crop.x * scaleX,
      crop.y * scaleY,
      crop.width * scaleX,
      crop.height * scaleY,
      0,
      0,
      canvas.width,
      canvas.height
    );

    return new Promise((resolve) => {
      canvas.toBlob((blob) => {
        resolve(blob);
      }, `image/${outputFormat}`, quality / 100);
    });
  }, [completedCrop, outputFormat, quality]);

  const processImage = async () => {
    if (!selectedFile) return;

    setLoading(true);
    try {
      let fileToProcess = selectedFile;

      // If cropping is active and a crop is completed, get the cropped image first
      if (showCrop && completedCrop) {
        const croppedBlob = await getCroppedImage();
        if (croppedBlob) {
          fileToProcess = new File([croppedBlob], selectedFile.name, {
            type: `image/${outputFormat}`,
          });
        }
      }

      const options = {
        maxSizeMB: 10,
        maxWidthOrHeight: Math.max(maxWidth, maxHeight),
        useWebWorker: true,
        fileType: `image/${outputFormat}`,
        initialQuality: quality / 100,
      };

      const compressedFile = await imageCompression(fileToProcess, options);

      // Additional resize if needed
      let finalFile = compressedFile;
      if (maxWidth !== 1920 || maxHeight !== 1080) {
        const img = new Image();
        img.src = URL.createObjectURL(compressedFile);
        await new Promise((resolve) => { img.onload = resolve; });

        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        if (maintainAspectRatio) {
          if (width > maxWidth) {
            height = (height * maxWidth) / width;
            width = maxWidth;
          }
          if (height > maxHeight) {
            width = (width * maxHeight) / height;
            height = maxHeight;
          }
        } else {
          width = maxWidth;
          height = maxHeight;
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);

        const blob = await new Promise<Blob>((resolve) => {
          canvas.toBlob((b) => resolve(b!), `image/${outputFormat}`, quality / 100);
        });
        finalFile = new File([blob], `processed.${outputFormat}`, { type: `image/${outputFormat}` });
      }

      setProcessedSize(finalFile.size);
      const url = URL.createObjectURL(finalFile);
      setProcessedUrl(url);
    } catch (error) {
      console.error('Error processing image:', error);
      alert('Error processing image. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const downloadImage = () => {
    if (!processedUrl) return;
    const a = document.createElement('a');
    a.href = processedUrl;
    a.download = `compressed-image.${outputFormat}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
  };

  const compressionRatio = originalSize > 0 && processedSize > 0
    ? Math.round((1 - processedSize / originalSize) * 100)
    : 0;

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      <div className="bg-white rounded-2xl shadow-2xl p-8">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-800 mb-2">
            📸 JPEG Image Compressor & Resizer
          </h1>
          <p className="text-gray-600">
            Instantly resize, compress, crop and convert your photos
          </p>
          <p className="text-sm text-gray-500 mt-1">
            Supports JPG, PNG, HEIC, WEBP formats
          </p>
        </div>

        {/* File Upload */}
        <div className="mb-8">
          <label className="flex flex-col items-center justify-center w-full h-48 border-4 border-dashed border-blue-300 rounded-xl cursor-pointer bg-blue-50 hover:bg-blue-100 transition-colors">
            <div className="flex flex-col items-center justify-center pt-5 pb-6">
              <svg className="w-16 h-16 mb-3 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
              </svg>
              <p className="mb-2 text-lg font-semibold text-gray-700">
                Click to upload or drag and drop
              </p>
              <p className="text-sm text-gray-500">JPG, PNG, HEIC, WEBP (MAX. 50MB)</p>
            </div>
            <input
              type="file"
              className="hidden"
              accept="image/jpeg,image/jpg,image/png,image/heic,image/webp"
              onChange={handleFileSelect}
            />
          </label>
        </div>

        {/* Settings Panel */}
        {selectedFile && (
          <div className="grid md:grid-cols-2 gap-6 mb-8">
            <div className="space-y-4">
              <h3 className="text-xl font-semibold text-gray-800 mb-4">⚙️ Settings</h3>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Quality: {quality}%
                </label>
                <input
                  type="range"
                  min="1"
                  max="100"
                  value={quality}
                  onChange={(e) => setQuality(Number(e.target.value))}
                  className="w-full h-2 bg-blue-200 rounded-lg appearance-none cursor-pointer"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Max Width (px)
                </label>
                <input
                  type="number"
                  value={maxWidth}
                  onChange={(e) => setMaxWidth(Number(e.target.value))}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Max Height (px)
                </label>
                <input
                  type="number"
                  value={maxHeight}
                  onChange={(e) => setMaxHeight(Number(e.target.value))}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Output Format
                </label>
                <select
                  value={outputFormat}
                  onChange={(e) => setOutputFormat(e.target.value as OutputFormat)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="jpeg">JPEG</option>
                  <option value="png">PNG</option>
                  <option value="webp">WEBP</option>
                </select>
              </div>

              <div className="flex items-center">
                <input
                  type="checkbox"
                  checked={maintainAspectRatio}
                  onChange={(e) => setMaintainAspectRatio(e.target.checked)}
                  className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                />
                <label className="ml-2 text-sm font-medium text-gray-700">
                  Maintain Aspect Ratio
                </label>
              </div>

              <button
                onClick={() => setShowCrop(!showCrop)}
                className="w-full px-6 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors font-semibold"
              >
                {showCrop ? '✓ Crop Mode Active' : '✂️ Enable Crop Mode'}
              </button>
            </div>

            {/* Stats */}
            <div className="space-y-4">
              <h3 className="text-xl font-semibold text-gray-800 mb-4">📊 Statistics</h3>

              <div className="bg-gray-50 p-4 rounded-lg">
                <p className="text-sm text-gray-600">Original Size</p>
                <p className="text-2xl font-bold text-gray-800">{formatBytes(originalSize)}</p>
              </div>

              {processedSize > 0 && (
                <>
                  <div className="bg-green-50 p-4 rounded-lg">
                    <p className="text-sm text-gray-600">Compressed Size</p>
                    <p className="text-2xl font-bold text-green-600">{formatBytes(processedSize)}</p>
                  </div>

                  <div className="bg-blue-50 p-4 rounded-lg">
                    <p className="text-sm text-gray-600">Space Saved</p>
                    <p className="text-2xl font-bold text-blue-600">{compressionRatio}%</p>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* Image Preview */}
        {previewUrl && (
          <div className="mb-8">
            <h3 className="text-xl font-semibold text-gray-800 mb-4">🖼️ Preview</h3>
            <div className="grid md:grid-cols-2 gap-6">
              <div>
                <p className="text-sm font-medium text-gray-700 mb-2">Original</p>
                <div className="border-2 border-gray-300 rounded-lg overflow-hidden bg-gray-100">
                  {showCrop ? (
                    <ReactCrop
                      crop={crop}
                      onChange={(c) => setCrop(c)}
                      onComplete={(c) => setCompletedCrop(c)}
                      aspect={maintainAspectRatio ? maxWidth / maxHeight : undefined}
                    >
                      <img
                        ref={imgRef}
                        src={previewUrl}
                        alt="Original"
                        className="max-w-full h-auto"
                      />
                    </ReactCrop>
                  ) : (
                    <img
                      src={previewUrl}
                      alt="Original"
                      className="max-w-full h-auto"
                    />
                  )}
                </div>
              </div>

              {processedUrl && (
                <div>
                  <p className="text-sm font-medium text-gray-700 mb-2">Processed</p>
                  <div className="border-2 border-green-300 rounded-lg overflow-hidden bg-gray-100">
                    <img
                      src={processedUrl}
                      alt="Processed"
                      className="max-w-full h-auto"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Hidden canvas for cropping */}
        <canvas ref={canvasRef} style={{ display: 'none' }} />

        {/* Action Buttons */}
        {selectedFile && (
          <div className="flex gap-4 justify-center">
            <button
              onClick={processImage}
              disabled={loading}
              className="px-8 py-4 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-semibold text-lg disabled:bg-gray-400 disabled:cursor-not-allowed"
            >
              {loading ? '⏳ Processing...' : '🚀 Compress & Process Image'}
            </button>

            {processedUrl && (
              <button
                onClick={downloadImage}
                className="px-8 py-4 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-semibold text-lg"
              >
                ⬇️ Download Image
              </button>
            )}
          </div>
        )}

        {/* Features List */}
        <div className="mt-12 pt-8 border-t border-gray-200">
          <h3 className="text-2xl font-bold text-gray-800 mb-4 text-center">✨ Features</h3>
          <div className="grid md:grid-cols-3 gap-6">
            <div className="text-center p-4">
              <div className="text-3xl mb-2">⚡</div>
              <h4 className="font-semibold text-gray-800 mb-1">Lightning Fast</h4>
              <p className="text-sm text-gray-600">Process images instantly with offline functionality</p>
            </div>
            <div className="text-center p-4">
              <div className="text-3xl mb-2">🎯</div>
              <h4 className="font-semibold text-gray-800 mb-1">Multi-Format Support</h4>
              <p className="text-sm text-gray-600">JPG, PNG, HEIC, WEBP formats supported</p>
            </div>
            <div className="text-center p-4">
              <div className="text-3xl mb-2">✂️</div>
              <h4 className="font-semibold text-gray-800 mb-1">Crop & Resize</h4>
              <p className="text-sm text-gray-600">Advanced cropping and resizing tools</p>
            </div>
            <div className="text-center p-4">
              <div className="text-3xl mb-2">🔒</div>
              <h4 className="font-semibold text-gray-800 mb-1">100% Private</h4>
              <p className="text-sm text-gray-600">All processing happens in your browser</p>
            </div>
            <div className="text-center p-4">
              <div className="text-3xl mb-2">📊</div>
              <h4 className="font-semibold text-gray-800 mb-1">Quality Control</h4>
              <p className="text-sm text-gray-600">Adjust compression without losing quality</p>
            </div>
            <div className="text-center p-4">
              <div className="text-3xl mb-2">💾</div>
              <h4 className="font-semibold text-gray-800 mb-1">Save Space</h4>
              <p className="text-sm text-gray-600">Reduce file sizes up to 90%</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
