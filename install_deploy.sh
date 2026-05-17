#!/bin/bash
set -e

echo "1. Downloading and Extracting Java (Eclipse Temurin JDK 17 for arm64)..."
rm -rf ~/jdk
mkdir -p ~/jdk
curl -L -s -o ~/jdk/jdk.tar.gz "https://github.com/adoptium/temurin17-binaries/releases/download/jdk-17.0.11%2B9/OpenJDK17U-jdk_aarch64_mac_hotspot_17.0.11_9.tar.gz"
tar -xzf ~/jdk/jdk.tar.gz -C ~/jdk
export JAVA_HOME=$(find ~/jdk -name "Home" -type d | head -n 1)
export PATH=$JAVA_HOME/bin:$PATH

echo "JAVA_HOME is $JAVA_HOME"
java -version

echo "2. Downloading and Extracting Android Command Line Tools..."
rm -rf ~/Android/Sdk/cmdline-tools
mkdir -p ~/Android/Sdk/cmdline-tools
curl -s -o ~/Android/Sdk/cmdline-tools/cmdline.zip "https://dl.google.com/android/repository/commandlinetools-mac-11076708_latest.zip"
unzip -q ~/Android/Sdk/cmdline-tools/cmdline.zip -d ~/Android/Sdk/cmdline-tools/
mv ~/Android/Sdk/cmdline-tools/cmdline-tools ~/Android/Sdk/cmdline-tools/latest
export ANDROID_HOME=~/Android/Sdk
export PATH=$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:$PATH

echo "3. Accepting Android SDK Licenses..."
yes | sdkmanager --licenses > /dev/null

echo "4. Installing Android SDK Packages..."
sdkmanager "platform-tools" "platforms;android-34" "build-tools;34.0.0" > /dev/null

echo "5. Checking ADB Devices..."
adb devices

echo "Installation of toolchain complete."
