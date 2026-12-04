package expo.modules.maletupdater

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.io.FileInputStream
import java.io.InputStream
import java.security.MessageDigest

/**
 * Módulo local que expone las operaciones necesarias para el self-update de la
 * variante sideload. La variante playstore no declara REQUEST_INSTALL_PACKAGES,
 * por lo que el instalador del sistema rechazará cualquier intento de instalar
 * un APK aunque se llame a este módulo.
 */
class MaletUpdaterModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("MaletUpdater")

    Function("canRequestPackageInstalls") {
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
        true
      } else {
        appContext.reactContext?.packageManager?.canRequestPackageInstalls() == true
      }
    }

    Function("openUnknownSourcesSettings") {
      val context = appContext.reactContext
        ?: throw IllegalStateException("React context is not available")
      val intent = Intent(
        Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
        Uri.parse("package:${context.packageName}")
      ).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }

      val activity = appContext.currentActivity
      if (activity != null) {
        activity.startActivity(intent)
      } else {
        context.startActivity(intent)
      }
    }

    Function("installApk") { uriString: String ->
      val context = appContext.reactContext
        ?: throw IllegalStateException("React context is not available")
      val parsed = Uri.parse(uriString)
      val contentUri = if (parsed.scheme == "content") {
        parsed
      } else {
        val filePath = parsed.path
          ?: throw IllegalArgumentException("APK URI has no path: $uriString")
        FileProvider.getUriForFile(
          context,
          "${context.packageName}.malet-updater",
          File(filePath)
        )
      }

      val intent = Intent(Intent.ACTION_VIEW).apply {
        setDataAndType(contentUri, "application/vnd.android.package-archive")
        addFlags(
          Intent.FLAG_GRANT_READ_URI_PERMISSION or
            Intent.FLAG_ACTIVITY_NEW_TASK
        )
      }

      val activity = appContext.currentActivity
      if (activity != null) {
        activity.startActivity(intent)
      } else {
        context.startActivity(intent)
      }
    }

    Function("sha256") { uriString: String ->
      sha256(uriString)
    }

    // Variante en segundo plano para no bloquear el hilo de JS con APKs grandes.
    AsyncFunction("sha256Async") { uriString: String ->
      sha256(uriString)
    }
  }

  private fun sha256(uriString: String): String {
    val context = appContext.reactContext
      ?: throw IllegalStateException("React context is not available")
    val uri = Uri.parse(uriString)
    val input: InputStream = if (uri.scheme == "file") {
      val filePath = uri.path
        ?: throw IllegalArgumentException("APK URI has no path: $uriString")
      FileInputStream(File(filePath))
    } else {
      context.contentResolver.openInputStream(uri)
        ?: throw IllegalArgumentException("Cannot open input stream for $uriString")
    }

    input.use { stream ->
      val digest = MessageDigest.getInstance("SHA-256")
      val buffer = ByteArray(DEFAULT_BUFFER_SIZE)
      while (true) {
        val read = stream.read(buffer)
        if (read <= 0) break
        digest.update(buffer, 0, read)
      }
      return digest.digest().joinToString(separator = "") { byte ->
        (byte.toInt() and 0xff).toString(16).padStart(2, '0')
      }
    }
  }
}
