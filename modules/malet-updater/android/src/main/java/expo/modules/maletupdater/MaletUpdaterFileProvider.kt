package expo.modules.maletupdater

import androidx.core.content.FileProvider

/**
 * Subclase sin lógica. Usar una clase propia evita que el manifest merger
 * confunda este provider con otros `androidx.core.content.FileProvider`
 * declarados por distintas librerías con otras authorities.
 */
class MaletUpdaterFileProvider : FileProvider()
