package com.secure.vault;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.os.storage.StorageManager;
import android.os.storage.StorageVolume;
import android.content.Context;

import androidx.activity.result.ActivityResult;
import androidx.documentfile.provider.DocumentFile;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.IOException;
import java.io.OutputStream;
import java.util.List;

@CapacitorPlugin(name = "UsbExport")
public class UsbExportPlugin extends Plugin {

    private static final int REQUEST_OPEN_TREE = 9001;
    private PluginCall savedCall;

    /**
     * Opens the system folder picker (ACTION_OPEN_DOCUMENT_TREE).
     * The user can navigate to their USB drive and pick a folder there.
     * Returns the chosen folder URI so we can write files into it.
     */
    @PluginMethod
    public void pickFolder(PluginCall call) {
        this.savedCall = call;
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION
                | Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
        startActivityForResult(call, intent, "handleFolderResult");
    }

    @ActivityCallback
    private void handleFolderResult(PluginCall call, ActivityResult result) {
        if (result.getResultCode() == Activity.RESULT_OK && result.getData() != null) {
            Uri treeUri = result.getData().getData();
            // Persist permissions across reboots
            getContext().getContentResolver().takePersistableUriPermission(
                    treeUri,
                    Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION
            );
            JSObject ret = new JSObject();
            ret.put("uri", treeUri.toString());
            call.resolve(ret);
        } else {
            call.reject("User cancelled folder selection");
        }
    }

    /**
     * Writes a file into the folder identified by the given tree URI.
     * @param call - {folderUri: string, fileName: string, data: string (base64 or plain text), mimeType: string}
     */
    @PluginMethod
    public void writeFile(PluginCall call) {
        String folderUriStr = call.getString("folderUri");
        String fileName = call.getString("fileName");
        String data = call.getString("data");
        String mimeType = call.getString("mimeType", "text/plain");

        if (folderUriStr == null || fileName == null || data == null) {
            call.reject("Missing required parameters: folderUri, fileName, data");
            return;
        }

        try {
            Uri folderUri = Uri.parse(folderUriStr);
            DocumentFile folder = DocumentFile.fromTreeUri(getContext(), folderUri);
            if (folder == null || !folder.canWrite()) {
                call.reject("Cannot write to selected folder");
                return;
            }

            // Create or overwrite the file
            DocumentFile existingFile = folder.findFile(fileName);
            if (existingFile != null) existingFile.delete();

            DocumentFile newFile = folder.createFile(mimeType, fileName);
            if (newFile == null) {
                call.reject("Could not create file: " + fileName);
                return;
            }

            try (OutputStream os = getContext().getContentResolver().openOutputStream(newFile.getUri())) {
                if (os == null) { call.reject("Could not open output stream"); return; }
                os.write(data.getBytes("UTF-8"));
                os.flush();
            }

            JSObject ret = new JSObject();
            ret.put("success", true);
            ret.put("uri", newFile.getUri().toString());
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Write failed: " + e.getMessage());
        }
    }

    /**
     * Writes binary (Base64) data to a file in the chosen folder.
     */
    @PluginMethod
    public void writeBase64File(PluginCall call) {
        String folderUriStr = call.getString("folderUri");
        String fileName = call.getString("fileName");
        String base64Data = call.getString("data");
        String mimeType = call.getString("mimeType", "application/octet-stream");

        if (folderUriStr == null || fileName == null || base64Data == null) {
            call.reject("Missing required parameters");
            return;
        }

        try {
            Uri folderUri = Uri.parse(folderUriStr);
            DocumentFile folder = DocumentFile.fromTreeUri(getContext(), folderUri);
            if (folder == null || !folder.canWrite()) {
                call.reject("Cannot write to selected folder");
                return;
            }

            // Create sub-folder if name contains /
            DocumentFile targetFolder = folder;
            if (fileName.contains("/")) {
                String[] parts = fileName.split("/", 2);
                DocumentFile sub = folder.findFile(parts[0]);
                if (sub == null) sub = folder.createDirectory(parts[0]);
                targetFolder = sub;
                fileName = parts[1];
            }

            DocumentFile existingFile = targetFolder.findFile(fileName);
            if (existingFile != null) existingFile.delete();

            DocumentFile newFile = targetFolder.createFile(mimeType, fileName);
            if (newFile == null) { call.reject("Could not create file"); return; }

            byte[] bytes = android.util.Base64.decode(base64Data, android.util.Base64.DEFAULT);
            try (OutputStream os = getContext().getContentResolver().openOutputStream(newFile.getUri())) {
                if (os == null) { call.reject("Could not open output stream"); return; }
                os.write(bytes);
                os.flush();
            }

            JSObject ret = new JSObject();
            ret.put("success", true);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Write failed: " + e.getMessage());
        }
    }
}
