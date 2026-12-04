plugins {
  kotlin("jvm") version "2.2.21"
}

kotlin { jvmToolchain(17) }

// Only Android-free sources: the module's pure files and its unit tests.
sourceSets {
  main {
    kotlin.setSrcDirs(listOf("../src/main/java"))
    kotlin.include("**/P256Codec.kt", "**/SecureCode.kt")
  }
  test { kotlin.setSrcDirs(listOf("../src/test/java")) }
}

dependencies {
  testImplementation("junit:junit:4.13.2")
  testImplementation("org.json:json:20240303")
}

tasks.test {
  val vectors = file("../../test/vectors.json")
  inputs.file(vectors) // re-run when the shared vectors change
  systemProperty("uds.secure.vectors", vectors.absolutePath)
  testLogging {
    events("passed", "failed", "skipped")
    exceptionFormat = org.gradle.api.tasks.testing.logging.TestExceptionFormat.FULL
  }
}
