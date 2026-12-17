const fs = require('fs');
const path = require('path');
const { withDangerousMod } = require('expo/config-plugins');

function patchExpoCameraKotlinSources(projectRoot) {
  const cameraModuleRoot = path.join(
    projectRoot,
    'node_modules',
    'expo-camera',
    'android',
    'src',
    'main',
    'java',
    'expo',
    'modules',
    'camera',
  );
  const viewPath = path.join(cameraModuleRoot, 'ExpoCameraView.kt');
  const resolvePath = path.join(
    cameraModuleRoot,
    'tasks',
    'ResolveTakenPicture.kt',
  );

  if (fs.existsSync(viewPath)) {
    let viewSrc = fs.readFileSync(viewPath, 'utf-8');
    let changedView = false;

    const oldOrientationBlock = `        val rotation = when (orientation) {
          in 45 until 135 -> Surface.ROTATION_270
          in 135 until 225 -> Surface.ROTATION_180
          in 225 until 315 -> Surface.ROTATION_90
          else -> Surface.ROTATION_0
        }`;
    const newOrientationBlock = `        // Match PreviewView display rotation so portrait-locked framing never flips 180° when flat/tilted
        val rotation = previewView.display?.rotation ?: Surface.ROTATION_0`;
    if (
      viewSrc.includes(oldOrientationBlock) &&
      !viewSrc.includes('previewView.display?.rotation ?: Surface.ROTATION_0')
    ) {
      viewSrc = viewSrc.replace(oldOrientationBlock, newOrientationBlock);
      changedView = true;
    }

    const oldCaptureBuilder = `    val imageCaptureBuilder = ImageCapture.Builder()
      .setResolutionSelector(resolutionSelector)
      .setFlashMode(currentFlashMode.mapToLens())`;
    const newCaptureBuilder = `    val imageCaptureBuilder = ImageCapture.Builder()
      .setResolutionSelector(resolutionSelector)
      .setTargetRotation(previewView.display?.rotation ?: Surface.ROTATION_0)
      .setFlashMode(currentFlashMode.mapToLens())`;
    if (
      viewSrc.includes(oldCaptureBuilder) &&
      !viewSrc.includes('.setTargetRotation(previewView.display?.rotation')
    ) {
      viewSrc = viewSrc.replace(oldCaptureBuilder, newCaptureBuilder);
      changedView = true;
    }

    const oldCaptureBlock = `        override fun onCaptureSuccess(image: ImageProxy) {
          val data = image.planes.toByteArray()

          if (options.fastMode) {
            promise.resolve(null)
          }

          cacheDirectory.let {
            scope.launch {
              val shouldMirror = mirror && lensFacing == CameraType.FRONT
              ResolveTakenPicture(data, promise, options, shouldMirror, runtime, it) { response: Bundle ->`;

    const newCaptureBlock = `        override fun onCaptureSuccess(image: ImageProxy) {
          val data = image.planes.toByteArray()
          val rotationDegrees = image.imageInfo.rotationDegrees
          android.util.Log.i("MasariCamera", "lens=\${lensFacing} imgRot=\${rotationDegrees} mirror=\${mirror} skip=\${options.skipProcessing}")

          if (options.fastMode) {
            promise.resolve(null)
          }

          cacheDirectory.let {
            scope.launch {
              val shouldMirror = mirror && lensFacing == CameraType.FRONT
              ResolveTakenPicture(data, promise, options, shouldMirror, runtime, it) { response: Bundle ->`;

    const oldResolveCall = `              }.resolve()`;
    const newResolveCall = `              }.withFallbackRotation(rotationDegrees).resolve()`;

    if (
      viewSrc.includes(oldCaptureBlock) &&
      !viewSrc.includes('image.imageInfo.rotationDegrees')
    ) {
      viewSrc = viewSrc.replace(oldCaptureBlock, newCaptureBlock);
      viewSrc = viewSrc.replace(oldResolveCall, newResolveCall);
      changedView = true;
    }

    if (changedView) {
      fs.writeFileSync(viewPath, viewSrc, 'utf-8');
    }
  }

  if (fs.existsSync(resolvePath)) {
    let resSrc = fs.readFileSync(resolvePath, 'utf-8');
    const oldBodyStart = `  private val quality: Int
    get() = (options.quality * 100).toInt()`;
    const newBodyStart = `  private var fallbackRotationDegrees: Int = 0

  fun withFallbackRotation(degrees: Int): ResolveTakenPicture {
    fallbackRotationDegrees = degrees
    return this
  }

  private val quality: Int
    get() = (options.quality * 100).toInt()`;
    if (
      resSrc.includes(oldBodyStart) &&
      !resSrc.includes('fallbackRotationDegrees')
    ) {
      resSrc = resSrc.replace(oldBodyStart, newBodyStart);
    }

    const oldOrientationRead = `        // Get orientation of the image from mImageData via inputStream
        val orientation = exifInterface.getAttributeInt(
          ExifInterface.TAG_ORIENTATION,
          ExifInterface.ORIENTATION_NORMAL
        )`;
    const newOrientationRead = `        // Get orientation of the image from mImageData via inputStream, falling back to CameraX ImageInfo.rotationDegrees
        val rawOrientation = exifInterface.getAttributeInt(
          ExifInterface.TAG_ORIENTATION,
          ExifInterface.ORIENTATION_UNDEFINED
        )
        val orientation = if (
          (rawOrientation == ExifInterface.ORIENTATION_UNDEFINED ||
            rawOrientation == ExifInterface.ORIENTATION_NORMAL) &&
          fallbackRotationDegrees != 0
        ) {
          rotationToExifOrientation(fallbackRotationDegrees).also {
            exifInterface.setAttribute(ExifInterface.TAG_ORIENTATION, it.toString())
          }
        } else {
          rawOrientation
        }`;
    if (
      resSrc.includes(oldOrientationRead) &&
      !resSrc.includes('rotationToExifOrientation(fallbackRotationDegrees)')
    ) {
      resSrc = resSrc.replace(oldOrientationRead, newOrientationRead);
    }

    const oldSkipExif = `        // read exif information
        val exifInterface = ExifInterface(filePath)`;
    const newSkipExif = `        // read exif information and preserve CameraX rotation when HAL leaves EXIF undefined
        val exifInterface = ExifInterface(filePath)
        val rawSkipOrientation = exifInterface.getAttributeInt(
          ExifInterface.TAG_ORIENTATION,
          ExifInterface.ORIENTATION_UNDEFINED
        )
        if (
          (rawSkipOrientation == ExifInterface.ORIENTATION_UNDEFINED ||
            rawSkipOrientation == ExifInterface.ORIENTATION_NORMAL) &&
          fallbackRotationDegrees != 0
        ) {
          exifInterface.setAttribute(
            ExifInterface.TAG_ORIENTATION,
            rotationToExifOrientation(fallbackRotationDegrees).toString()
          )
          exifInterface.saveAttributes()
        }`;
    if (
      resSrc.includes(oldSkipExif) &&
      !resSrc.includes('rawSkipOrientation')
    ) {
      resSrc = resSrc.replace(oldSkipExif, newSkipExif);
    }

    const oldHelperTail = `  // Get rotation degrees from Exif orientation enum
  private fun getImageRotation(orientation: Int) = when (orientation) {`;
    const newHelperTail = `  private fun rotationToExifOrientation(rotationDegrees: Int) = when (((rotationDegrees % 360) + 360) % 360) {
    90 -> ExifInterface.ORIENTATION_ROTATE_90
    180 -> ExifInterface.ORIENTATION_ROTATE_180
    270 -> ExifInterface.ORIENTATION_ROTATE_270
    else -> ExifInterface.ORIENTATION_NORMAL
  }

  // Get rotation degrees from Exif orientation enum
  private fun getImageRotation(orientation: Int) = when (orientation) {`;
    if (
      resSrc.includes(oldHelperTail) &&
      !resSrc.includes('private fun rotationToExifOrientation')
    ) {
      resSrc = resSrc.replace(oldHelperTail, newHelperTail);
    }

    fs.writeFileSync(resolvePath, resSrc, 'utf-8');
  }
}

module.exports = function withExpoCameraRotationFix(config) {
  return withDangerousMod(config, [
    'android',
    (modConfig) => {
      patchExpoCameraKotlinSources(modConfig.modRequest.projectRoot);
      return modConfig;
    },
  ]);
};

module.exports.patchExpoCameraKotlinSources = patchExpoCameraKotlinSources;
