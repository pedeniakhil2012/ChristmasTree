package com.pedeniakhil.smartcam

import android.Manifest
import android.annotation.SuppressLint
import android.content.pm.PackageManager
import android.graphics.ImageFormat
import android.graphics.Rect
import android.graphics.YuvImage
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.util.Base64
import android.util.Size
import android.view.MotionEvent
import android.view.WindowManager
import android.widget.Button
import android.widget.EditText
import android.widget.TextView
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.annotation.OptIn
import androidx.appcompat.app.AppCompatActivity
import androidx.camera.core.Camera
import androidx.camera.core.CameraSelector
import androidx.camera.core.ExperimentalGetImage
import androidx.camera.core.FocusMeteringAction
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageProxy
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.video.FileOutputOptions
import androidx.camera.video.Quality
import androidx.camera.video.QualitySelector
import androidx.camera.video.Recorder
import androidx.camera.video.Recording
import androidx.camera.video.VideoCapture
import androidx.camera.video.VideoRecordEvent
import androidx.camera.view.PreviewView
import androidx.core.content.ContextCompat
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.objects.ObjectDetection
import com.google.mlkit.vision.objects.defaults.ObjectDetectorOptions
import okhttp3.Call
import okhttp3.Callback
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MultipartBody
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.asRequestBody
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.IOException
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean

class MainActivity : AppCompatActivity() {

    private lateinit var previewView: PreviewView
    private lateinit var tvStatus: TextView
    private lateinit var etServerUrl: EditText
    private lateinit var etCameraKey: EditText
    private lateinit var btnToggle: Button

    private val client = OkHttpClient.Builder()
        .connectTimeout(3, TimeUnit.SECONDS)
        .writeTimeout(5, TimeUnit.SECONDS)
        .readTimeout(5, TimeUnit.SECONDS)
        .build()
    private val cameraExecutor = Executors.newSingleThreadExecutor()
    private val mainHandler = Handler(Looper.getMainLooper())

    private var cameraProvider: ProcessCameraProvider? = null
    private var camera: Camera? = null
    private var videoCapture: VideoCapture<Recorder>? = null
    private var activeRecording: Recording? = null

    private var isStreaming = false
    private var useFrontCamera = false
    private var torchEnabled = false
    private var currentZoom = 1.0f

    private val isPushingFrame = AtomicBoolean(false)
    private var frameCounter = 0
    private var lastFramePushMs = 0L
    private var lastAlertMs = 0L
    private var lastPeriodicMs = 0L
    private var wasPersonPresent = false
    private var latestJpegBytes: ByteArray? = null

    private val objectDetector by lazy {
        val options = ObjectDetectorOptions.Builder()
            .setDetectorMode(ObjectDetectorOptions.STREAM_MODE)
            .enableClassification()
            .build()
        ObjectDetection.getClient(options)
    }

    private val permissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { perms ->
        if (perms.values.all { it }) {
            startCamera()
        } else {
            Toast.makeText(this, "Camera & Audio permissions required", Toast.LENGTH_LONG).show()
        }
    }

    @SuppressLint("ClickableViewAccessibility")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // Keep phone screen & CPU awake until the app is closed
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        setContentView(R.layout.activity_main)

        previewView = findViewById(R.id.previewView)
        tvStatus = findViewById(R.id.tvStatus)
        etServerUrl = findViewById(R.id.etServerUrl)
        etCameraKey = findViewById(R.id.etCameraKey)
        btnToggle = findViewById(R.id.btnToggleStream)

        // Manual Tap-to-Focus on the preview
        previewView.setOnTouchListener { _, event ->
            if (event.action == MotionEvent.ACTION_UP) {
                triggerFocusAt(event.x, event.y)
            }
            true
        }

        btnToggle.setOnClickListener {
            if (isStreaming) {
                stopCamera()
            } else {
                checkPermissionsAndStart()
            }
        }
    }

    private fun triggerFocusAt(x: Float, y: Float) {
        val cam = camera ?: return
        val factory = previewView.meteringPointFactory
        val point = factory.createPoint(x, y)
        val action = FocusMeteringAction.Builder(
            point,
            FocusMeteringAction.FLAG_AF or FocusMeteringAction.FLAG_AE
        )
            .setAutoCancelDuration(5, TimeUnit.SECONDS)
            .build()

        cam.cameraControl.startFocusAndMetering(action)
        tvStatus.text = "Manual Focus set • Auto-focus active"
    }

    private fun checkPermissionsAndStart() {
        val needed = arrayOf(Manifest.permission.CAMERA, Manifest.permission.RECORD_AUDIO)
        val missing = needed.filter {
            ContextCompat.checkSelfPermission(this, it) != PackageManager.PERMISSION_GRANTED
        }
        if (missing.isEmpty()) {
            startCamera()
        } else {
            permissionLauncher.launch(missing.toTypedArray())
        }
    }

    private fun startCamera() {
        isStreaming = true
        btnToggle.text = "Stop AI Security Camera"
        tvStatus.text = "LIVE AI • Screen Awake • Tap to Focus"

        val future = ProcessCameraProvider.getInstance(this)
        future.addListener({
            cameraProvider = future.get()
            bindCameraUseCases()
        }, ContextCompat.getMainExecutor(this))
    }

    private fun stopCamera() {
        isStreaming = false
        btnToggle.text = "Start AI Security Camera"
        tvStatus.text = "Stopped"
        activeRecording?.stop()
        cameraProvider?.unbindAll()
    }

    @OptIn(ExperimentalGetImage::class)
    private fun bindCameraUseCases() {
        val provider = cameraProvider ?: return
        provider.unbindAll()

        val selector = if (useFrontCamera) {
            CameraSelector.DEFAULT_FRONT_CAMERA
        } else {
            CameraSelector.DEFAULT_BACK_CAMERA
        }

        val preview = Preview.Builder().build().also {
            it.setSurfaceProvider(previewView.surfaceProvider)
        }

        val recorder = Recorder.Builder()
            .setQualitySelector(QualitySelector.from(Quality.SD))
            .build()
        videoCapture = VideoCapture.withOutput(recorder)

        @Suppress("DEPRECATION")
        val analysis = ImageAnalysis.Builder()
            .setTargetResolution(Size(640, 480))
            .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
            .build()

        analysis.setAnalyzer(cameraExecutor) { imageProxy ->
            processFrame(imageProxy)
        }

        camera = provider.bindToLifecycle(this, selector, preview, videoCapture, analysis)
        camera?.cameraControl?.enableTorch(torchEnabled)
        camera?.cameraControl?.setZoomRatio(currentZoom)

        // Trigger initial center auto-focus
        previewView.post {
            triggerFocusAt(previewView.width / 2f, previewView.height / 2f)
        }
    }

    @OptIn(ExperimentalGetImage::class)
    private fun processFrame(imageProxy: ImageProxy) {
        val mediaImage = imageProxy.image
        if (mediaImage == null || !isStreaming) {
            imageProxy.close()
            return
        }

        val now = System.currentTimeMillis()
        frameCounter++

        // Fast, lightweight 60% JPEG for zero-lag streaming
        val jpegBytes = imageProxyToJpegFast(imageProxy, 60)
        if (jpegBytes != null) {
            latestJpegBytes = jpegBytes
        }

        // 1. Push live frame every ~200ms (~5 FPS) without piling up
        if (now - lastFramePushMs >= 200 && jpegBytes != null && isPushingFrame.compareAndSet(false, true)) {
            lastFramePushMs = now
            pushLiveFrame(jpegBytes)
        }

        // 2. Run ML Kit detection on every 2nd frame for fast 0.3s alert response without lag
        if (frameCounter % 2 == 0) {
            val inputImage = InputImage.fromMediaImage(mediaImage, imageProxy.imageInfo.rotationDegrees)
            objectDetector.process(inputImage)
                .addOnSuccessListener { detectedObjects ->
                    val detected = detectedObjects.firstOrNull()
                    val personNow = detected != null
                    val isNewPerson = personNow && !wasPersonPresent
                    wasPersonPresent = personNow

                    if (personNow && (isNewPerson || now - lastAlertMs > 8_000) && jpegBytes != null) {
                        lastAlertMs = now
                        val label = detected?.labels?.firstOrNull()?.text ?: "Person / Motion"
                        mainHandler.post {
                            tvStatus.text = "Alert: $label detected! Sending email..."
                        }
                        uploadPhotoBytes(jpegBytes, isAnomaly = true, label = "$label Detected")
                        recordShortClip("$label Detected")
                    } else if (now - lastPeriodicMs > 60_000 && jpegBytes != null) {
                        lastPeriodicMs = now
                        uploadPhotoBytes(jpegBytes, isAnomaly = false, label = "Timeline Snapshot")
                    }
                }
                .addOnCompleteListener {
                    imageProxy.close()
                }
        } else {
            imageProxy.close()
        }
    }

    private fun pushLiveFrame(jpegBytes: ByteArray) {
        val baseUrl = etServerUrl.text.toString().trim().trimEnd('/')
        val camKey = etCameraKey.text.toString().trim()
        val dataUrl = "data:image/jpeg;base64," + Base64.encodeToString(jpegBytes, Base64.NO_WRAP)

        val bodyJson = JSONObject().put("frame", dataUrl).toString()
        val req = Request.Builder()
            .url("$baseUrl/api/camera/frame")
            .addHeader("X-Camera-Key", camKey)
            .post(bodyJson.toRequestBody("application/json".toMediaType()))
            .build()

        client.newCall(req).enqueue(object : Callback {
            override fun onFailure(call: Call, e: IOException) {
                isPushingFrame.set(false)
            }
            override fun onResponse(call: Call, response: Response) {
                isPushingFrame.set(false)
                response.use {
                    val text = it.body?.string() ?: return
                    try {
                        val cmd = JSONObject(text).optJSONObject("command") ?: return
                        val wantFront = cmd.optString("facing_mode", "environment") == "user"
                        val wantTorch = cmd.optInt("torch", 0) == 1
                        val wantZoom = cmd.optDouble("zoom", 1.0).toFloat()
                        val wantPhoto = cmd.optInt("take_photo", 0) == 1

                        if (wantPhoto) {
                            latestJpegBytes?.let { snap ->
                                uploadPhotoBytes(snap, isAnomaly = false, label = "Live Photo")
                            }
                        }

                        mainHandler.post {
                            if (wantFront != useFrontCamera && isStreaming) {
                                useFrontCamera = wantFront
                                bindCameraUseCases()
                            }
                            if (wantTorch != torchEnabled) {
                                torchEnabled = wantTorch
                                camera?.cameraControl?.enableTorch(torchEnabled)
                            }
                            if (wantZoom != currentZoom) {
                                currentZoom = wantZoom
                                camera?.cameraControl?.setZoomRatio(currentZoom)
                            }
                        }
                    } catch (_: Exception) {}
                }
            }
        })
    }

    private fun uploadPhotoBytes(bytes: ByteArray, isAnomaly: Boolean, label: String) {
        val baseUrl = etServerUrl.text.toString().trim().trimEnd('/')
        val camKey = etCameraKey.text.toString().trim()

        val body = MultipartBody.Builder()
            .setType(MultipartBody.FORM)
            .addFormDataPart("kind", "photo")
            .addFormDataPart("is_anomaly", isAnomaly.toString())
            .addFormDataPart("detection_label", label)
            .addFormDataPart(
                "file",
                "snapshot.jpg",
                bytes.toRequestBody("image/jpeg".toMediaType())
            )
            .build()

        val req = Request.Builder()
            .url("$baseUrl/api/captures")
            .addHeader("X-Camera-Key", camKey)
            .post(body)
            .build()

        client.newCall(req).enqueue(object : Callback {
            override fun onFailure(call: Call, e: IOException) {}
            override fun onResponse(call: Call, response: Response) { response.close() }
        })
    }

    private fun recordShortClip(label: String) {
        val capture = videoCapture ?: return
        if (activeRecording != null) return

        val outFile = File(cacheDir, "clip_${System.currentTimeMillis()}.mp4")
        val outputOptions = FileOutputOptions.Builder(outFile).build()

        val recording = capture.output
            .prepareRecording(this, outputOptions)
            .apply {
                if (ContextCompat.checkSelfPermission(
                        this@MainActivity,
                        Manifest.permission.RECORD_AUDIO
                    ) == PackageManager.PERMISSION_GRANTED
                ) {
                    withAudioEnabled()
                }
            }
            .start(ContextCompat.getMainExecutor(this)) { event ->
                if (event is VideoRecordEvent.Finalize) {
                    activeRecording = null
                    if (!event.hasError()) {
                        uploadVideoFile(outFile, label)
                    } else {
                        outFile.delete()
                    }
                }
            }

        activeRecording = recording
        mainHandler.postDelayed({
            recording.stop()
        }, 4500)
    }

    private fun uploadVideoFile(file: File, label: String) {
        val baseUrl = etServerUrl.text.toString().trim().trimEnd('/')
        val camKey = etCameraKey.text.toString().trim()

        val body = MultipartBody.Builder()
            .setType(MultipartBody.FORM)
            .addFormDataPart("kind", "video")
            .addFormDataPart("is_anomaly", "true")
            .addFormDataPart("detection_label", label)
            .addFormDataPart(
                "file",
                file.name,
                file.asRequestBody("video/mp4".toMediaType())
            )
            .build()

        val req = Request.Builder()
            .url("$baseUrl/api/captures")
            .addHeader("X-Camera-Key", camKey)
            .post(body)
            .build()

        client.newCall(req).enqueue(object : Callback {
            override fun onFailure(call: Call, e: IOException) { file.delete() }
            override fun onResponse(call: Call, response: Response) {
                response.close()
                file.delete()
            }
        })
    }

    private fun imageProxyToJpegFast(imageProxy: ImageProxy, quality: Int): ByteArray? {
        return try {
            val yBuffer = imageProxy.planes[0].buffer
            val uBuffer = imageProxy.planes[1].buffer
            val vBuffer = imageProxy.planes[2].buffer

            val ySize = yBuffer.remaining()
            val uSize = uBuffer.remaining()
            val vSize = vBuffer.remaining()

            val nv21 = ByteArray(ySize + uSize + vSize)
            yBuffer.get(nv21, 0, ySize)
            vBuffer.get(nv21, ySize, vSize)
            uBuffer.get(nv21, ySize + vSize, uSize)

            val yuvImage = YuvImage(nv21, ImageFormat.NV21, imageProxy.width, imageProxy.height, null)
            val out = ByteArrayOutputStream()
            yuvImage.compressToJpeg(Rect(0, 0, imageProxy.width, imageProxy.height), quality, out)
            out.toByteArray()
        } catch (_: Exception) {
            null
        }
    }

    override fun onDestroy() {
        super.onDestroy()
        window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        stopCamera()
        cameraExecutor.shutdown()
    }
}
