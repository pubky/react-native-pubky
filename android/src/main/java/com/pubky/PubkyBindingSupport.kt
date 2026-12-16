package com.pubky

import com.facebook.react.bridge.Promise
import android.util.Base64
import org.json.JSONArray
import org.json.JSONObject
import uniffi.pubkycore.AccountInfo
import uniffi.pubkycore.QuotaLimits
import uniffi.pubkycore.RateQuotaLimit
import uniffi.pubkycore.StorageQuotaLimit
import uniffi.pubkycore.TransportErrorKind
import uniffi.pubkycore.EventStreamConfig
import uniffi.pubkycore.EventStreamUser
import uniffi.pubkycore.CustomGrantProof
import uniffi.pubkycore.GrantApprovalMode
import uniffi.pubkycore.GrantAuthFlowConfig
import uniffi.pubkycore.GrantAuthFlowStateRecord
import uniffi.pubkycore.PubkyClientConfig
import uniffi.pubkycore.PubkyCoreException
import uniffi.pubkycore.StorageListOptions
import uniffi.pubkycore.StorageListPage
import uniffi.pubkycore.StorageLockInfo
import uniffi.pubkycore.StorageResourceStats
import uniffi.pubkycore.VerifiedCustomGrantProof

internal object PubkyBridge {
    fun objectValue(json: String): JSONObject = JSONObject(json)

    fun optionalString(value: JSONObject, key: String): String? =
        if (value.has(key) && !value.isNull(key)) value.getString(key) else null

    fun optionalULong(value: JSONObject, key: String): ULong? {
        if (!value.has(key) || value.isNull(key)) return null
        val raw = value.get(key)
        return when (raw) {
            is String -> raw.toULongOrNull()
            is Number -> {
                val number = raw.toDouble()
                if (!number.isFinite() || number < 0 || number % 1.0 != 0.0) null
                else number.toULong()
            }
            else -> null
        } ?: throw IllegalArgumentException("$key must be an unsigned integer")
    }

    fun optionalUShort(value: JSONObject, key: String): UShort? {
        val result = optionalULong(value, key) ?: return null
        require(result <= UShort.MAX_VALUE.toULong()) { "$key exceeds UInt16" }
        return result.toUShort()
    }

    fun optionalBytes(value: JSONObject, key: String): ByteArray? =
        optionalString(value, key)?.let { requiredBytes(it, key) }

    fun requiredBytes(base64: String, field: String): ByteArray {
        val bytes = try {
            Base64.decode(base64, Base64.NO_WRAP)
        } catch (error: IllegalArgumentException) {
            throw IllegalArgumentException("$field must be valid base64", error)
        }
        // Android's decoder skips invalid characters; reject anything that doesn't round-trip, like iOS.
        require(Base64.encodeToString(bytes, Base64.NO_WRAP) == base64) { "$field must be valid base64" }
        return bytes
    }

    fun grantApprovalMode(value: JSONObject): GrantApprovalMode? =
        when (optionalString(value, "approvalFormat")) {
            null -> null
            "bareGrant" -> GrantApprovalMode.BARE_GRANT
            "signedApprovalV1" -> GrantApprovalMode.SIGNED_APPROVAL_V1
            else -> throw IllegalArgumentException(
                "approvalFormat must be bareGrant or signedApprovalV1",
            )
        }

    fun clientConfig(json: String): PubkyClientConfig {
        val value = objectValue(json)
        return PubkyClientConfig(
            useTestnet = value.optBoolean("useTestnet", false),
            testnetHost = optionalString(value, "testnetHost"),
            requestTimeoutMs = optionalULong(value, "requestTimeoutMs"),
            readTimeoutMs = optionalULong(value, "readTimeoutMs"),
            poolMaxIdlePerHost = optionalULong(value, "poolMaxIdlePerHost"),
            maxErrorBodyBytes = optionalULong(value, "maxErrorBodyBytes"),
            userAgentExtra = optionalString(value, "userAgentExtra"),
        )
    }

    fun listOptions(json: String): StorageListOptions {
        val value = objectValue(json)
        return StorageListOptions(
            reverse = value.optBoolean("reverse", false),
            shallow = value.optBoolean("shallow", false),
            limit = optionalUShort(value, "limit"),
            cursor = optionalString(value, "cursor"),
        )
    }

    fun grantFlowConfig(json: String): GrantAuthFlowConfig {
        val value = objectValue(json)
        return GrantAuthFlowConfig(
            capabilities = value.optString("capabilities", ""),
            clientId = value.optString("clientId", ""),
            homeserver = optionalString(value, "homeserver"),
            signupToken = optionalString(value, "signupToken"),
            relay = optionalString(value, "relay"),
            clientSecret = optionalBytes(value, "clientSecret"),
            clientKeySecret = optionalBytes(value, "clientKeySecret"),
            approvalFormat = grantApprovalMode(value),
            xSource = optionalString(value, "xSource"),
            xSuccess = optionalString(value, "xSuccess"),
            xError = optionalString(value, "xError"),
            xCancel = optionalString(value, "xCancel"),
        )
    }

    fun grantFlowState(json: String): GrantAuthFlowStateRecord {
        val value = objectValue(json)
        return GrantAuthFlowStateRecord(
            authorizationUrl = value.getString("authorizationUrl"),
            clientKeySecret = requiredBytes(value.getString("clientKeySecret"), "clientKeySecret"),
            approvalKeySecret = optionalBytes(value, "approvalKeySecret"),
        )
    }

    fun customGrantProof(json: String): CustomGrantProof {
        val value = objectValue(json)
        return CustomGrantProof(
            grant = value.getString("grant"),
            proof = value.getString("proof"),
        )
    }

    fun customGrantProof(proof: CustomGrantProof): String = JSONObject()
        .put("grant", proof.grant)
        .put("proof", proof.proof)
        .toString()

    fun verifiedCustomGrantProof(proof: VerifiedCustomGrantProof): String = JSONObject()
        .put("identity", proof.identity)
        .put("clientId", proof.clientId)
        .put("clientPublicKey", proof.clientPublicKey)
        .put("grantId", proof.grantId)
        .put("capabilities", JSONArray(proof.capabilities.map { capability ->
            JSONObject()
                .put("path", capability.path)
                .put("permission", capability.permission)
        }))
        .put("grantIssuedAt", proof.grantIssuedAt.toString())
        .put("grantExpiresAt", proof.grantExpiresAt.toString())
        .put("proofIssuedAt", proof.proofIssuedAt.toString())
        .put("nonce", proof.nonce)
        .put("dataJson", proof.dataJson)
        .toString()

    fun eventStreamConfig(json: String): EventStreamConfig {
        val value = objectValue(json)
        val users = value.optJSONArray("users") ?: JSONArray()
        val paths = value.optJSONArray("paths") ?: JSONArray()
        return EventStreamConfig(
            users = (0 until users.length()).map { index ->
                val user = users.getJSONObject(index)
                EventStreamUser(
                    publicKey = user.optString("publicKey", ""),
                    cursor = optionalULong(user, "cursor"),
                )
            },
            homeserver = optionalString(value, "homeserver"),
            paths = (0 until paths.length()).map(paths::getString),
            limit = optionalUShort(value, "limit"),
            maxEventBytes = optionalULong(value, "maxEventBytes"),
            live = value.optBoolean("live", false),
            reverse = value.optBoolean("reverse", false),
            sessionSecret = optionalString(value, "sessionSecret"),
        )
    }

    fun listPage(page: StorageListPage): String = JSONObject()
        .put("entries", JSONArray(page.entries))
        .apply { page.nextCursor?.let { put("nextCursor", it) } }
        .toString()

    fun stats(stats: StorageResourceStats?): String? = stats?.let {
        JSONObject()
            .apply { it.contentLength?.let { value -> put("contentLength", value.toString()) } }
            .apply { it.contentType?.let { value -> put("contentType", value) } }
            .apply { it.lastModifiedMs?.let { value -> put("lastModifiedMs", value.toString()) } }
            .apply { it.etag?.let { value -> put("etag", value) } }
            .toString()
    }

    private fun rate(limit: RateQuotaLimit): JSONObject = when (limit) {
        RateQuotaLimit.Unlimited -> JSONObject().put("kind", "unlimited")
        is RateQuotaLimit.Rate -> JSONObject().put("kind", "rate").put("value", limit.value)
    }

    private fun limits(limits: QuotaLimits) = JSONObject().apply {
        limits.storageQuotaMb?.let { limit ->
            put("storageQuotaMb", when (limit) {
                StorageQuotaLimit.Unlimited -> JSONObject().put("kind", "unlimited")
                is StorageQuotaLimit.Megabytes -> JSONObject().put("kind", "megabytes")
                    .put("value", limit.value.toString())
            })
        }
        limits.rateRead?.let { put("rateRead", rate(it)) }
        limits.rateWrite?.let { put("rateWrite", rate(it)) }
        limits.rateReadBurst?.let { put("rateReadBurst", it.toLong()) }
        limits.rateWriteBurst?.let { put("rateWriteBurst", it.toLong()) }
        limits.allowedWritePaths?.let { put("allowedWritePaths", JSONArray(it)) }
    }

    fun account(info: AccountInfo): String = JSONObject()
        .put("pubky", info.pubky)
        .put("createdAt", info.createdAt)
        .put("disabled", info.disabled)
        .put("usedBytes", info.usedBytes.toString())
        .put("quota", JSONObject()
            .put("effective", limits(info.quota.effective))
            .put("overrides", limits(info.quota.overrides)))
        .toString()

    fun lockInfo(id: String, info: StorageLockInfo): String = JSONObject()
        .put("id", id)
        .put("path", info.path)
        .put("token", info.token)
        .put("timeoutSeconds", info.timeoutSeconds.toString())
        .toString()

    fun flowState(state: GrantAuthFlowStateRecord): String = JSONObject()
        .put("authorizationUrl", state.authorizationUrl)
        .put("clientKeySecret", Base64.encodeToString(state.clientKeySecret, Base64.NO_WRAP))
        .apply {
            state.approvalKeySecret?.let {
                put("approvalKeySecret", Base64.encodeToString(it, Base64.NO_WRAP))
            }
        }
        .toString()

    fun reject(error: Throwable, operation: String, promise: Promise) {
        val (code, message) = errorPayload(error, operation)
        promise.reject(code, message, error)
    }

    fun errorPayload(error: Throwable, operation: String): Pair<String, String> {
        var code = "PUBKY_UNKNOWN"
        val value = JSONObject().put("kind", "unknown").put("operation", operation)

        when (error) {
            is PubkyCoreException.Transport -> {
                code = "PUBKY_TRANSPORT"
                value.put("kind", "transport").put("message", error.details)
                value.put("transportKind", when (error.kind) {
                    TransportErrorKind.TIMEOUT -> "timeout"
                    TransportErrorKind.CONNECTION -> "connection"
                    TransportErrorKind.TLS_VERIFICATION -> "tlsVerification"
                    TransportErrorKind.BODY -> "body"
                    TransportErrorKind.DECODE -> "decode"
                    TransportErrorKind.INVALID_REQUEST -> "invalidRequest"
                    TransportErrorKind.OTHER -> "other"
                })
            }
            is PubkyCoreException.Server -> {
                code = "PUBKY_SERVER"
                error.retryAfterSecs?.let { value.put("retryAfterSecs", it.toString()) }
                value.put("kind", "server").put("status", error.status.toInt()).put("message", error.details)
            }
            is PubkyCoreException.Validation -> {
                code = "PUBKY_VALIDATION"
                value.put("kind", "validation").put("message", error.details)
            }
            is PubkyCoreException.DecodeJson -> {
                code = "PUBKY_DECODE_JSON"
                value.put("kind", "decodeJson").put("message", error.details)
            }
            is PubkyCoreException.Pkarr -> {
                code = "PUBKY_PKARR"
                value.put("kind", "pkarr").put("retryable", error.retryable).put("message", error.details)
            }
            is PubkyCoreException.Parse -> {
                code = "PUBKY_PARSE"
                value.put("kind", "parse").put("message", error.details)
            }
            is PubkyCoreException.Authentication -> {
                code = "PUBKY_AUTHENTICATION"
                value.put("kind", "authentication").put("expired", error.expired).put("message", error.details)
            }
            is PubkyCoreException.Build -> {
                code = "PUBKY_BUILD"
                value.put("kind", "build").put("message", error.details)
            }
            is PubkyCoreException.State -> {
                code = "PUBKY_STATE"
                value.put("kind", "state").put("message", error.details)
            }
            is PubkyCoreException.CredentialRefresh -> {
                code = "PUBKY_CREDENTIAL_REFRESH"
                value.put("kind", "credentialRefresh")
                val status = error.status
                if (status != null) {
                    value.put("status", status.toInt())
                        .put("message", "Grant credential refresh failed with status $status")
                } else {
                    value.put("message", "Grant credential refresh failed")
                }
            }
            is PubkyCoreException.Oversized -> {
                code = "PUBKY_OVERSIZED"
                value.put("kind", "oversized")
                    .put("limit", error.limit.toString())
                    .put("response", error.details)
                    .put("message", "${error.details} exceeds the ${error.limit}-byte limit")
            }
            is IllegalArgumentException, is org.json.JSONException -> {
                code = "PUBKY_VALIDATION"
                value.put("kind", "validation").put("message", error.message ?: error.toString())
            }
            else -> value.put("message", error.message ?: error.toString())
        }

        return code to value.toString()
    }
}
