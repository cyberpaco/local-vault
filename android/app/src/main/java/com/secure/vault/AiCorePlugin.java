package com.secure.vault;

import android.content.Context;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import com.google.ai.edge.aicore.GenerativeModel;
import com.google.ai.edge.aicore.GenerationConfig;
import com.google.ai.edge.aicore.Content;
import com.google.ai.edge.aicore.java.GenerativeModelFutures;
import com.google.ai.edge.aicore.GenerateContentResponse;
import com.google.common.util.concurrent.ListenableFuture;
import com.google.common.util.concurrent.FutureCallback;
import com.google.common.util.concurrent.Futures;
import com.google.common.util.concurrent.MoreExecutors;

@CapacitorPlugin(name = "AiCore")
public class AiCorePlugin extends Plugin {

    private GenerativeModel generativeModel;
    private GenerativeModelFutures modelFutures;

    @Override
    public void load() {
        super.load();
        try {
            Context context = getContext().getApplicationContext();
            
            // Build the GenerationConfig with the application context
            GenerationConfig.Builder builder = new GenerationConfig.Builder();
            builder.setContext(context);
            builder.setTemperature(0.1f);
            builder.setMaxOutputTokens(1024);
            GenerationConfig generationConfig = builder.build();

            // Instantiate the GenerativeModel targeting Gemini Nano
            generativeModel = new GenerativeModel(generationConfig, null);
            modelFutures = GenerativeModelFutures.from(generativeModel);
        } catch (Exception e) {
            android.util.Log.e("AiCorePlugin", "Failed to initialize GenerativeModel", e);
        }
    }

    @PluginMethod
    public void generateContent(PluginCall call) {
        String prompt = call.getString("prompt");
        if (prompt == null || prompt.isEmpty()) {
            call.reject("Prompt is required");
            return;
        }

        if (modelFutures == null) {
            call.reject("AiCore GenerativeModel is not initialized or not supported on this device");
            return;
        }

        try {
            // Build Content object using Content.Builder
            Content content = new Content.Builder()
                    .addText(prompt)
                    .build();

            ListenableFuture<GenerateContentResponse> future = modelFutures.generateContent(content);
            Futures.addCallback(future, new FutureCallback<GenerateContentResponse>() {
                @Override
                public void onSuccess(GenerateContentResponse result) {
                    JSObject ret = new JSObject();
                    ret.put("text", result.getText());
                    call.resolve(ret);
                }

                @Override
                public void onFailure(Throwable t) {
                    call.reject("Inference failed: " + t.getMessage(), new Exception(t));
                }
            }, MoreExecutors.directExecutor());
        } catch (Exception e) {
            call.reject("Failed to execute inference: " + e.getMessage(), e);
        }
    }
}
