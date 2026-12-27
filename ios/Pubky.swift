import Foundation
import React

@objc(Pubky)
class Pubky: RCTEventEmitter {
    let bridgeState = PubkyBridgeState()

    override init() {
        super.init()
    }

    @objc override static func requiresMainQueueSetup() -> Bool {
        return false
    }

    override func supportedEvents() -> [String]! {
        return [
            "PubkyEvent",
            "PubkyStorageEvent",
            "PubkyStorageEventError",
            "PubkyStorageEventComplete",
        ]
    }

    override func invalidate() {
        let resources = bridgeState.invalidate()
        for nativeId in resources.eventStreamIds {
            _ = react_native_pubky.stopEventStream(subscriptionId: nativeId)
        }
        // JavaScript can no longer release these locks, so unlock them now instead of waiting for the server timeout.
        let locks = resources.storageLocks
        if !locks.isEmpty {
            Task { for storageLock in locks { try? storageLock.unlock() } }
        }
        react_native_pubky.removeEventListener()
        super.invalidate()
    }

    // UniFFI callbacks can arrive on any thread. The weak emitter is only set at initialization.
    final class EventListenerImpl: EventListener, @unchecked Sendable {
        private weak var pubky: Pubky?

        init(pubky: Pubky) {
            self.pubky = pubky
        }

        func onEventOccurred(eventData: String) {
            pubky?.sendEvent(withName: "PubkyEvent", body: eventData)
        }
    }

    @objc(setEventListener:withRejecter:)
    func setEventListener(_ resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        let listener = EventListenerImpl(pubky: self)
        react_native_pubky.setEventListener(listener: listener)
        resolve(nil)
    }

    @objc(removeEventListener:withRejecter:)
    func removeEventListener(_ resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        react_native_pubky.removeEventListener()
        resolve(nil)
    }

    @objc(auth:secretKey:withResolver:withRejecter:)
    func auth(_ url: String, secretKey: String, resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        Task {
            do {
                let result = try await react_native_pubky.auth(url: url, secretKey: secretKey)
                resolve(result)
            } catch {
                reject("auth Error", "Failed to auth", error)
            }
        }
    }

    @objc(authWithCapabilities:secretKey:approvedCapabilities:withResolver:withRejecter:)
    func authWithCapabilities(_ url: String, secretKey: String, approvedCapabilities: String, resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        Task {
            do {
                let result = try await react_native_pubky.authWithCapabilities(
                    url: url,
                    secretKey: secretKey,
                    approvedCapabilities: approvedCapabilities
                )
                resolve(result)
            } catch {
                reject("authWithCapabilities Error", "Failed to authorize selected capabilities", error)
            }
        }
    }

    @objc(parseAuthUrl:withResolver:withRejecter:)
    func parseAuthUrl(_ url: String, resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        do {
            let result = react_native_pubky.parseAuthUrl(url: url)
            resolve(result)
        } catch {
            reject("parseAuthUrl Error", "Failed to parse auth url", error)
        }
    }

    @objc(parseDeepLink:withResolver:withRejecter:)
    func parseDeepLink(_ url: String, resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        do {
            let result = react_native_pubky.parseDeepLink(url: url)
            resolve(result)
        } catch {
            reject("parseDeepLink Error", "Failed to parse deep link", error)
        }
    }

    @objc(publish:recordContent:secretKey:withResolver:withRejecter:)
    func publish(recordName: String, recordContent: String, secretKey: String, resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        Task {
            do {
                let result = try await react_native_pubky.publish(recordName: recordName, recordContent: recordContent, secretKey: secretKey)
                resolve(result)
            } catch {
                reject("publish Error", "Failed to publish", error)
            }
        }
    }

    @objc(resolve:withResolver:withRejecter:)
    func resolve(publicKey: String, resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        Task {
            do {
                let result = try await react_native_pubky.resolve(publicKey: publicKey)
                resolve(result)
            } catch {
                reject("resolve Error", "Failed to resolve", error)
            }
        }
    }

    @objc(getSignupToken:adminPassword:withResolver:withRejecter:)
    func getSignupToken(_ homeserverPubky: String, adminPassword: String, resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        Task {
            do {
                let result = try await react_native_pubky.getSignupToken(homeserverPubky: homeserverPubky, adminPassword: adminPassword)
                resolve(result)
            } catch {
                reject("getSignupToken Error", "Failed to get signup token", error)
            }
        }
    }

    @objc(signUp:homeserver:signupToken:clientId:withResolver:withRejecter:)
    func signUp(_ secretKey: String, homeserver: String, signupToken: String?, clientId: String, resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        Task {
            do {
                let result = try await react_native_pubky.signUp(secretKey: secretKey, homeserver: homeserver, signupToken: signupToken, clientId: clientId)
                resolve(result)
            } catch {
                reject("signUp Error", "Failed to sign up", error)
            }
        }
    }

    @objc(signUpGrant:homeserver:signupToken:clientId:withResolver:withRejecter:)
    func signUpGrant(_ secretKey: String, homeserver: String, signupToken: String?, clientId: String, resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        Task {
            do {
                let result = try await react_native_pubky.signUpGrant(secretKey: secretKey, homeserver: homeserver, signupToken: signupToken, clientId: clientId)
                resolve(result)
            } catch {
                reject("signUpGrant Error", "Failed to sign up with grant auth", error)
            }
        }
    }

    @objc(republishHomeserver:homeserver:withResolver:withRejecter:)
    func republishHomeserver(_ secretKey: String, homeserver: String, resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        Task {
            do {
                let result = try await react_native_pubky.republishHomeserver(secretKey: secretKey, homeserver: homeserver)
                resolve(result)
            } catch {
                reject("republishHomeserver Error", "Failed to republish homeserver", error)
            }
        }
    }

    @objc(signIn:clientId:withResolver:withRejecter:)
    func signIn(_ secretKey: String, clientId: String, resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        Task {
            do {
                let result = try await react_native_pubky.signIn(secretKey: secretKey, clientId: clientId)
                resolve(result)
            } catch {
                reject("signIn Error", "Failed to sign in", error)
            }
        }
    }

    @objc(signInGrant:clientId:withResolver:withRejecter:)
    func signInGrant(_ secretKey: String, clientId: String, resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        Task {
            do {
                let result = try await react_native_pubky.signInGrant(secretKey: secretKey, clientId: clientId)
                resolve(result)
            } catch {
                reject("signInGrant Error", "Failed to sign in with grant auth", error)
            }
        }
    }

    @objc(signOut:withResolver:withRejecter:)
    func signOut(_ sessionSecret: String, resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        Task {
            do {
                let result = try await react_native_pubky.signOut(sessionSecret: sessionSecret)
                resolve(result)
            } catch {
                reject("signOut Error", "Failed to sign out", error)
            }
        }
    }

    @objc(getAccount:withResolver:withRejecter:)
    func getAccount(_ sessionSecret: String, resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        Task {
            do { resolve(try PubkyBridge.account(sessionAccount(sessionSecret: sessionSecret))) }
            catch { PubkyBridge.reject(error, operation: "getAccount", reject: reject) }
        }
    }

    @objc(listGrants:withResolver:withRejecter:)
    func listGrants(_ sessionSecret: String, resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        Task {
            do { resolve(try react_native_pubky.listGrants(sessionSecret: sessionSecret)) }
            catch { PubkyBridge.reject(error, operation: "listGrants", reject: reject) }
        }
    }

    @objc(dispatchReviewRequest:publicKey:storeDir:storeKey:withResolver:withRejecter:)
    func dispatchReviewRequest(_ authUrl: String, publicKey: String, storeDir: String, storeKey: String, resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        Task {
            do {
                // An empty key means no store yet: review creates none.
                if !storeKey.isEmpty { try PubkyBridge.excludeFromBackup(storeDir) }
                resolve(try react_native_pubky.dispatchReviewRequest(authUrl: authUrl, publicKey: publicKey, storeDir: storeDir, storeKey: storeKey))
            } catch { PubkyBridge.reject(error, operation: "dispatchReviewRequest", reject: reject) }
        }
    }

    @objc(dispatchApproveRequest:secretKey:storeDir:storeKey:review:withResolver:withRejecter:)
    func dispatchApproveRequest(_ authUrl: String, secretKey: String, storeDir: String, storeKey: String, review: String, resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        Task {
            do {
                // An empty key is refused natively: the folder is left alone.
                if !storeKey.isEmpty { try PubkyBridge.excludeFromBackup(storeDir) }
                try react_native_pubky.dispatchApproveRequest(authUrl: authUrl, secretKey: secretKey, storeDir: storeDir, storeKey: storeKey, review: review)
                resolve(nil)
            } catch { PubkyBridge.reject(error, operation: "dispatchApproveRequest", reject: reject) }
        }
    }

    @objc(dispatchResume:storeDir:storeKey:withResolver:withRejecter:)
    func dispatchResume(_ secretKey: String, storeDir: String, storeKey: String, resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        Task {
            do {
                if !storeKey.isEmpty { try PubkyBridge.excludeFromBackup(storeDir) }
                resolve(try react_native_pubky.dispatchResume(secretKey: secretKey, storeDir: storeDir, storeKey: storeKey))
            } catch { PubkyBridge.reject(error, operation: "dispatchResume", reject: reject) }
        }
    }

    @objc(dispatchInstallId:storeDir:storeKey:withResolver:withRejecter:)
    func dispatchInstallId(_ secretKey: String, storeDir: String, storeKey: String, resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        Task {
            do {
                if !storeKey.isEmpty { try PubkyBridge.excludeFromBackup(storeDir) }
                resolve(try react_native_pubky.dispatchInstallId(secretKey: secretKey, storeDir: storeDir, storeKey: storeKey))
            } catch { PubkyBridge.reject(error, operation: "dispatchInstallId", reject: reject) }
        }
    }

    @objc(dispatchRestore:storeDir:storeKey:remembered:confirmed:startAgain:withResolver:withRejecter:)
    func dispatchRestore(_ secretKey: String, storeDir: String, storeKey: String, remembered: String?, confirmed: String?, startAgain: Bool, resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        Task {
            do {
                // An empty key is refused natively: the folder is left alone.
                if !storeKey.isEmpty { try PubkyBridge.excludeFromBackup(storeDir) }
                resolve(try react_native_pubky.dispatchRestore(secretKey: secretKey, storeDir: storeDir, storeKey: storeKey, remembered: remembered, confirmed: confirmed, startAgain: startAgain))
            } catch { PubkyBridge.reject(error, operation: "dispatchRestore", reject: reject) }
        }
    }

    @objc(dispatchTakeOverSigning:storeDir:storeKey:confirmed:withResolver:withRejecter:)
    func dispatchTakeOverSigning(_ secretKey: String, storeDir: String, storeKey: String, confirmed: String?, resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        Task {
            do {
                // An empty key is refused natively: the folder is left alone.
                if !storeKey.isEmpty { try PubkyBridge.excludeFromBackup(storeDir) }
                resolve(try react_native_pubky.dispatchTakeOverSigning(secretKey: secretKey, storeDir: storeDir, storeKey: storeKey, confirmed: confirmed))
            } catch { PubkyBridge.reject(error, operation: "dispatchTakeOverSigning", reject: reject) }
        }
    }

    @objc(dispatchEnrolledApps:storeDir:storeKey:withResolver:withRejecter:)
    func dispatchEnrolledApps(_ publicKey: String, storeDir: String, storeKey: String, resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        Task {
            do {
                if !storeKey.isEmpty { try PubkyBridge.excludeFromBackup(storeDir) }
                resolve(try react_native_pubky.dispatchEnrolledApps(publicKey: publicKey, storeDir: storeDir, storeKey: storeKey))
            } catch { PubkyBridge.reject(error, operation: "dispatchEnrolledApps", reject: reject) }
        }
    }

    @objc(dispatchNameApp:clientId:publicKey:storeDir:storeKey:withResolver:withRejecter:)
    func dispatchNameApp(_ appId: String, clientId: String, publicKey: String, storeDir: String, storeKey: String, resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        Task {
            do {
                if !storeKey.isEmpty { try PubkyBridge.excludeFromBackup(storeDir) }
                resolve(NSNumber(value: try react_native_pubky.dispatchNameApp(appId: appId, clientId: clientId, publicKey: publicKey, storeDir: storeDir, storeKey: storeKey)))
            } catch { PubkyBridge.reject(error, operation: "dispatchNameApp", reject: reject) }
        }
    }

    @objc(dispatchAppEnrolled:publicKey:storeDir:storeKey:withResolver:withRejecter:)
    func dispatchAppEnrolled(_ clientId: String, publicKey: String, storeDir: String, storeKey: String, resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        Task {
            do {
                if !storeKey.isEmpty { try PubkyBridge.excludeFromBackup(storeDir) }
                resolve(NSNumber(value: try react_native_pubky.dispatchAppEnrolled(clientId: clientId, publicKey: publicKey, storeDir: storeDir, storeKey: storeKey)))
            } catch { PubkyBridge.reject(error, operation: "dispatchAppEnrolled", reject: reject) }
        }
    }

    @objc(dispatchRevokeApp:secretKey:storeDir:storeKey:withResolver:withRejecter:)
    func dispatchRevokeApp(_ clientId: String, secretKey: String, storeDir: String, storeKey: String, resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        Task {
            do {
                if !storeKey.isEmpty { try PubkyBridge.excludeFromBackup(storeDir) }
                resolve(NSNumber(value: try react_native_pubky.dispatchRevokeApp(clientId: clientId, secretKey: secretKey, storeDir: storeDir, storeKey: storeKey)))
            } catch { PubkyBridge.reject(error, operation: "dispatchRevokeApp", reject: reject) }
        }
    }

    @objc(revokeGrant:grantId:withResolver:withRejecter:)
    func revokeGrant(_ sessionSecret: String, grantId: String, resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        Task {
            do {
                let result = try await react_native_pubky.revokeGrant(sessionSecret: sessionSecret, grantId: grantId)
                resolve(result)
            } catch {
                reject("revokeGrant Error", "Failed to revoke grant", error)
            }
        }
    }

    @objc(revalidateSession:withResolver:withRejecter:)
    func revalidateSession(_ sessionSecret: String, resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        Task {
            do {
                let result = try await react_native_pubky.revalidateSession(sessionSecret: sessionSecret)
                resolve(result)
            } catch {
                reject("revalidateSession Error", "Failed to revalidate session", error)
            }
        }
    }

    @objc(put:content:secretKey:clientId:withResolver:withRejecter:)
    func put(_ url: String, content: String, secretKey: String, clientId: String, resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        Task {
            do {
                let result = try await react_native_pubky.put(url: url, content: content, secretKey: secretKey, clientId: clientId)
                resolve(result)
            } catch {
                reject("put Error", "Failed to put", error)
            }
        }
    }

    @objc(get:withResolver:withRejecter:)
    func get(_ url: String, resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        Task {
            do {
                let result = try await react_native_pubky.get(url: url)
                resolve(result)
            } catch {
                reject("get Error", "Failed to get", error)
            }
        }
    }

    @objc(publishHttps:target:secretKey:withResolver:withRejecter:)
    func publishHttps(_ recordName: String, target: String, secretKey: String, resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        Task {
            do {
                let result = try await react_native_pubky.publishHttps(recordName: recordName, target: target, secretKey: secretKey)
                resolve(result)
            } catch {
                reject("publishHttps Error", "Failed to publish HTTPS record", error)
            }
        }
    }

    @objc(resolveHttps:withResolver:withRejecter:)
    func resolveHttps(_ publicKey: String, resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        Task {
            do {
                let result = try await react_native_pubky.resolveHttps(publicKey: publicKey)
                resolve(result)
            } catch {
                reject("resolveHttps Error", "Failed to resolve HTTPS record", error)
            }
        }
    }

    @objc(list:withResolver:withRejecter:)
    func list(_ url: String, resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        Task {
            do {
                let result = try await react_native_pubky.list(url: url)
                resolve(result)
            } catch {
                reject("list Error", "Failed to list", error)
            }
        }
    }

    @objc(deleteFile:secretKey:clientId:withResolver:withRejecter:)
    func deleteFile(_ url: String, secretKey: String, clientId: String, resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        Task {
            do {
                let result = try await react_native_pubky.deleteFile(url: url, secretKey: secretKey, clientId: clientId)
                resolve(result)
            } catch {
                reject("list Error", "Failed to deleteFile", error)
            }
        }
    }

    @objc(generateSecretKey:withRejecter:)
    func generateSecretKey(_ resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        Task {
            do {
                let result = react_native_pubky.generateSecretKey()
                resolve(result)
            } catch {
                reject("generateSecretKey Error", "Failed to generate secret key", error)
            }
        }
    }

    @objc(getPublicKeyFromSecretKey:withResolver:withRejecter:)
    func getPublicKeyFromSecretKey(_ secretKey: String, resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        Task {
            do {
                let result = react_native_pubky.getPublicKeyFromSecretKey(secretKey: secretKey)
                resolve(result)
            } catch {
                reject("getPublicKeyFromSecretKey Error", "Failed to get public key", error)
            }
        }
    }

    @objc(createRecoveryFile:passphrase:withResolver:withRejecter:)
    func createRecoveryFile(_ secretKey: String, passphrase: String, resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        do {
            let result = react_native_pubky.createRecoveryFile(secretKey: secretKey, passphrase: passphrase)
            resolve(result)
        } catch {
            reject("createRecoveryFile Error", "Failed to create recovery file", error)
        }
    }

    @objc(decryptRecoveryFile:passphrase:withResolver:withRejecter:)
    func decryptRecoveryFile(_ recoveryFile: String, passphrase: String, resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        do {
            let result = react_native_pubky.decryptRecoveryFile(recoveryFile: recoveryFile, passphrase: passphrase)
            resolve(result)
        } catch {
            reject("decryptRecoveryFile Error", "Failed to decrypt recovery file", error)
        }
    }

    @objc(getHomeserver:withResolver:withRejecter:)
    func getHomeserver(_ pubky: String, resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        Task {
            do {
                let result = try await react_native_pubky.getHomeserver(pubky: pubky)
                resolve(result)
            } catch {
                reject("getHomeserver Error", "Failed to get homeserver", error)
            }
        }
    }

    @objc(generateMnemonicPhrase:withRejecter:)
    func generateMnemonicPhrase(_ resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        Task {
            do {
                let result = react_native_pubky.generateMnemonicPhrase()
                resolve(result)
            } catch {
                reject("generateMnemonicPhrase Error", "Failed to generate mnemonic phrase", error)
            }
        }
    }

    @objc(mnemonicPhraseToKeypair:withResolver:withRejecter:)
    func mnemonicPhraseToKeypair(_ mnemonicPhrase: String, resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        Task {
            do {
                let result = react_native_pubky.mnemonicPhraseToKeypair(mnemonicPhrase: mnemonicPhrase)
                resolve(result)
            } catch {
                reject("mnemonicPhraseToKeypair Error", "Failed to convert mnemonic phrase to keypair", error)
            }
        }
    }

    @objc(generateMnemonicPhraseAndKeypair:withRejecter:)
    func generateMnemonicPhraseAndKeypair(_ resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        Task {
            do {
                let result = react_native_pubky.generateMnemonicPhraseAndKeypair()
                resolve(result)
            } catch {
                reject("generateMnemonicPhraseAndKeypair Error", "Failed to generate mnemonic phrase and keypair", error)
            }
        }
    }

    @objc(validateMnemonicPhrase:withResolver:withRejecter:)
    func validateMnemonicPhrase(_ mnemonicPhrase: String, resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        Task {
            do {
                let result = react_native_pubky.validateMnemonicPhrase(mnemonicPhrase: mnemonicPhrase)
                resolve(result)
            } catch {
                reject("validateMnemonicPhrase Error", "Failed to validate mnemonic phrase", error)
            }
        }
    }

    @objc(startAuthFlow:clientId:withResolver:withRejecter:)
    func startAuthFlow(_ capabilities: String, clientId: String, resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        Task {
            do {
                let result = react_native_pubky.startAuthFlow(capabilitiesStr: capabilities, clientId: clientId)
                resolve(result)
            } catch {
                reject("startAuthFlow Error", "Failed to start auth flow", error)
            }
        }
    }

    @objc(startGrantAuthFlow:clientId:withResolver:withRejecter:)
    func startGrantAuthFlow(_ capabilities: String, clientId: String, resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        Task {
            do {
                let result = react_native_pubky.startGrantAuthFlow(capabilitiesStr: capabilities, clientId: clientId)
                resolve(result)
            } catch {
                reject("startGrantAuthFlow Error", "Failed to start grant auth flow", error)
            }
        }
    }

    @objc(awaitAuthApproval:withRejecter:)
    func awaitAuthApproval(_ resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        Task {
            do {
                let result = react_native_pubky.awaitAuthApproval()
                resolve(result)
            } catch {
                reject("awaitAuthApproval Error", "Failed to await auth approval", error)
            }
        }
    }

    @objc(awaitGrantAuthApproval:withRejecter:)
    func awaitGrantAuthApproval(_ resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        Task {
            do {
                let result = react_native_pubky.awaitGrantAuthApproval()
                resolve(result)
            } catch {
                reject("awaitGrantAuthApproval Error", "Failed to await grant auth approval", error)
            }
        }
    }

    @objc(putWithSession:content:sessionSecret:withResolver:withRejecter:)
    func putWithSession(_ url: String, content: String, sessionSecret: String, resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        Task {
            do {
                let result = react_native_pubky.putWithSession(url: url, content: content, sessionSecret: sessionSecret)
                resolve(result)
            } catch {
                reject("putWithSession Error", "Failed to put with session", error)
            }
        }
    }

    @objc(deleteWithSession:sessionSecret:withResolver:withRejecter:)
    func deleteWithSession(_ url: String, sessionSecret: String, resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
        Task {
            do {
                let result = react_native_pubky.deleteWithSession(url: url, sessionSecret: sessionSecret)
                resolve(result)
            } catch {
                reject("deleteWithSession Error", "Failed to delete with session", error)
            }
        }
    }
}
