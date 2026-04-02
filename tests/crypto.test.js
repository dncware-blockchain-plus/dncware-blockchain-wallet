// Copyright (c) 2025 Toshiba Digital Solutions Corporation.
// This source code is licensed under the MIT license.

describe('Crypto Operations Tests', () => {
    beforeEach(() => {
        // Clear storage before each test
        global._local_store.clear();
        global._session_store.clear();
    });

    function generateRandomString(length) {
        return new Uint16Array(getRandomBytes(length)).map(c => String.fromCharCode(c)).join('');
    }

    function arraysEqual(arr1, arr2) {
        return JSON.stringify([...new Uint8Array(arr1)]) === JSON.stringify([...new Uint8Array(arr2)]);
    }

    describe('UTF-8 Encoding/Decoding', () => {
        test('should correctly encode and decode UTF-8 strings', () => {
            const originalString = generateRandomString(60000);
            const encoded = encodeUTF8(originalString);
            const decoded = decodeUTF8(encoded);
            
            expect(decoded).toBe(originalString);
        });

        test('should handle empty strings', () => {
            const emptyString = '';
            const encoded = encodeUTF8(emptyString);
            const decoded = decodeUTF8(encoded);
            
            expect(decoded).toBe(emptyString);
        });

        test('should handle special characters', () => {
            const specialString = '🔐💻🌐🚀✨';
            const encoded = encodeUTF8(specialString);
            const decoded = decodeUTF8(encoded);
            
            expect(decoded).toBe(specialString);
        });
    });

    describe('PBKDF2 Key Derivation', () => {
        test('should generate consistent keys from same password and salt', async () => {
            const password = 'testPassword123';
            const salt = getRandomBytes(16);
            
            const bytes1 = await getBytesByPBKDF2(password, salt, 32);
            const bytes2 = await getBytesByPBKDF2(password, salt, 32);
            
            expect(arraysEqual(bytes1, bytes2)).toBe(true);
        });

        test('should generate different keys for different passwords', async () => {
            const salt = getRandomBytes(16);
            
            const bytes1 = await getBytesByPBKDF2('password1', salt, 32);
            const bytes2 = await getBytesByPBKDF2('password2', salt, 32);
            
            expect(arraysEqual(bytes1, bytes2)).toBe(false);
        });

        test('should generate different keys for different salts', async () => {
            const password = 'testPassword';
            const salt1 = getRandomBytes(16);
            const salt2 = getRandomBytes(16);
            
            const bytes1 = await getBytesByPBKDF2(password, salt1, 32);
            const bytes2 = await getBytesByPBKDF2(password, salt2, 32);
            
            expect(arraysEqual(bytes1, bytes2)).toBe(false);
        });
    });

    describe('AES Key Operations', () => {
        test('should import and export AES keys correctly', async () => {
            const salt = getRandomBytes(16);
            const bytes = await getBytesByPBKDF2('password', salt, 32);
            
            const key = await importAESKey(bytes);
            const exportedBytes = await exportAESKey(key);
            
            expect(arraysEqual(bytes, exportedBytes)).toBe(true);
        });

        test('should handle different key sizes', async () => {
            const salt = getRandomBytes(16);
            
            // Test 256-bit key
            const bytes256 = await getBytesByPBKDF2('password', salt, 32);
            const key256 = await importAESKey(bytes256);
            const exported256 = await exportAESKey(key256);
            
            expect(arraysEqual(bytes256, exported256)).toBe(true);
            expect(exported256.byteLength).toBe(32);
        });
    });

    describe('AES Encryption/Decryption', () => {
        let aesKey;

        beforeEach(async () => {
            const salt = getRandomBytes(16);
            const bytes = await getBytesByPBKDF2('testPassword', salt, 32);
            aesKey = await importAESKey(bytes);
        });

        test('should encrypt and decrypt data correctly (small data)', async () => {
            const plainData = getRandomBytes(10001);
            
            const encrypted = await encryptAES(aesKey, plainData);
            const decrypted = await decryptAES(aesKey, encrypted);
            
            expect(arraysEqual(plainData, decrypted)).toBe(true);
        });

        test('should encrypt and decrypt large data correctly', async () => {
            const plainData = new ArrayBuffer(1000001);
            
            const encrypted = await encryptAES(aesKey, plainData);
            const decrypted = await decryptAES(aesKey, encrypted);
            
            expect(arraysEqual(plainData, decrypted)).toBe(true);
        });

        test('should produce different ciphertext for same plaintext', async () => {
            const plainData = getRandomBytes(1000);
            
            const encrypted1 = await encryptAES(aesKey, plainData);
            const encrypted2 = await encryptAES(aesKey, plainData);
            
            // Ciphertext should be different due to random IV
            expect(arraysEqual(encrypted1, encrypted2)).toBe(false);
            
            // But both should decrypt to the same plaintext
            const decrypted1 = await decryptAES(aesKey, encrypted1);
            const decrypted2 = await decryptAES(aesKey, encrypted2);
            
            expect(arraysEqual(decrypted1, decrypted2)).toBe(true);
            expect(arraysEqual(plainData, decrypted1)).toBe(true);
        });

        test('should handle empty data', async () => {
            const emptyData = new ArrayBuffer(0);
            
            const encrypted = await encryptAES(aesKey, emptyData);
            const decrypted = await decryptAES(aesKey, encrypted);
            
            expect(decrypted.byteLength).toBe(0);
        });

        test('should fail with wrong key', async () => {
            const plainData = getRandomBytes(1000);
            const encrypted = await encryptAES(aesKey, plainData);
            
            // Create a different key
            const salt2 = getRandomBytes(16);
            const bytes2 = await getBytesByPBKDF2('wrongPassword', salt2, 32);
            const wrongKey = await importAESKey(bytes2);
            
            // Decryption with wrong key should fail
            await expect(decryptAES(wrongKey, encrypted)).rejects.toThrow();
        });
    });

    describe('Base64 Encoding/Decoding', () => {
        test('should encode and decode small data correctly', async () => {
            const originalData = getRandomBytes(10001);
            
            const base64 = await encodeBase64(originalData);
            const decoded = await decodeBase64(base64);
            
            expect(arraysEqual(originalData, decoded)).toBe(true);
        });

        test('should encode and decode large data correctly', async () => {
            const originalData = new ArrayBuffer(1000001);
            
            const base64 = await encodeBase64(originalData);
            const decoded = await decodeBase64(base64);
            
            expect(arraysEqual(originalData, decoded)).toBe(true);
        });

        test('should handle empty data', async () => {
            const emptyData = new ArrayBuffer(0);
            
            const base64 = await encodeBase64(emptyData);
            const decoded = await decodeBase64(base64);
            
            expect(decoded.byteLength).toBe(0);
        });

        test('should produce valid base64 strings', async () => {
            const testData = getRandomBytes(1000);
            const base64 = await encodeBase64(testData);
            
            // Base64 string should only contain valid characters
            expect(base64).toMatch(/^[A-Za-z0-9+/]*={0,2}$/);
        });

        test('should handle various data sizes', async () => {
            const sizes = [1, 2, 3, 100, 1000, 10000];
            
            for (const size of sizes) {
                const data = getRandomBytes(size);
                const base64 = await encodeBase64(data);
                const decoded = await decodeBase64(base64);
                
                expect(arraysEqual(data, decoded)).toBe(true);
            }
        });
    });

    describe('Integration Tests', () => {
        test('should handle complete encryption workflow', async () => {
            const password = 'mySecurePassword123';
            const plaintext = 'This is a secret message that needs to be encrypted!';
            
            // Generate salt and derive key
            const salt = getRandomBytes(16);
            const keyBytes = await getBytesByPBKDF2(password, salt, 32);
            const key = await importAESKey(keyBytes);
            
            // Convert plaintext to bytes
            const plaintextBytes = encodeUTF8(plaintext);
            
            // Encrypt
            const encrypted = await encryptAES(key, plaintextBytes);
            
            // Encode to base64 for storage/transmission
            const base64Encrypted = await encodeBase64(encrypted);
            
            // Decode from base64
            const decodedEncrypted = await decodeBase64(base64Encrypted);
            
            // Decrypt
            const decryptedBytes = await decryptAES(key, decodedEncrypted);
            
            // Convert back to string
            const decryptedText = decodeUTF8(decryptedBytes);
            
            expect(decryptedText).toBe(plaintext);
        });

        test('should handle binary data correctly', async () => {
            const binaryData = new Uint8Array(1000);
            for (let i = 0; i < binaryData.length; i++) {
                binaryData[i] = i % 256;
            }
            
            const salt = getRandomBytes(16);
            const keyBytes = await getBytesByPBKDF2('password', salt, 32);
            const key = await importAESKey(keyBytes);
            
            const encrypted = await encryptAES(key, binaryData.buffer);
            const base64 = await encodeBase64(encrypted);
            const decoded = await decodeBase64(base64);
            const decrypted = await decryptAES(key, decoded);
            
            expect(arraysEqual(binaryData.buffer, decrypted)).toBe(true);
        });
    });

    describe('Original Test Recreation', () => {
        test('should recreate the exact original crypto test scenario', async () => {
            // Recreate the exact test from test-crypto.js
            
            // Test 1: Large UTF-8 string encoding/decoding (60000 bytes)
            const str = new Uint16Array(getRandomBytes(60000)).map(c => String.fromCharCode(c)).join('');
            const coded = encodeUTF8(str);
            const decoded = decodeUTF8(coded);
            expect(decoded).toBe(str);

            // Test 2: PBKDF2 key derivation and AES key import/export
            const salt = getRandomBytes(16);
            const bytes = await getBytesByPBKDF2("password", salt, 32);
            const key = await importAESKey(bytes);
            const expo = await exportAESKey(key);
            expect(arraysEqual(bytes, expo)).toBe(true);

            // Test 3: AES encryption/decryption with 10001 bytes
            const plain1 = getRandomBytes(10001);
            const coded1 = await encryptAES(key, plain1);
            const decoded1 = await decryptAES(key, coded1);
            expect(arraysEqual(plain1, decoded1)).toBe(true);

            // Test 4: Base64 encoding/decoding with 10001 bytes
            const b64_1 = await encodeBase64(plain1);
            const decoded1b64 = await decodeBase64(b64_1);
            expect(arraysEqual(plain1, decoded1b64)).toBe(true);

            // Test 5: Large data AES encryption/decryption (1MB+)
            const plain2 = new ArrayBuffer(1000001);
            const coded2 = await encryptAES(key, plain2);
            const decoded2 = await decryptAES(key, coded2);
            expect(arraysEqual(plain2, decoded2)).toBe(true);

            // Test 6: Large data Base64 encoding/decoding (1MB+)
            const b64_2 = await encodeBase64(plain2);
            const decoded2b64 = await decodeBase64(b64_2);
            expect(arraysEqual(plain2, decoded2b64)).toBe(true);
        });
    });

    describe('Error Handling', () => {
        test('should handle invalid base64 input', async () => {
            const invalidBase64 = 'invalid!@#$%base64';
            
            try {
                await decodeBase64(invalidBase64);
                fail('Expected decodeBase64 to throw an error');
            } catch (error) {
                expect(error.message).toContain('Invalid character');
            }
        });

        test('should handle corrupted encrypted data', async () => {
            const salt = getRandomBytes(16);
            const keyBytes = await getBytesByPBKDF2('password', salt, 32);
            const key = await importAESKey(keyBytes);
            
            const plainData = getRandomBytes(1000);
            const encrypted = await encryptAES(key, plainData);
            
            // Corrupt the encrypted data
            const corruptedData = new Uint8Array(encrypted);
            corruptedData[0] = corruptedData[0] ^ 0xFF; // Flip bits
            
            await expect(decryptAES(key, corruptedData.buffer)).rejects.toThrow();
        });
    });
});