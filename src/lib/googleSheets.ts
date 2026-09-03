import { initializeApp, getApps, getApp } from "firebase/app";
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  User,
  signOut,
} from "firebase/auth";
import firebaseConfig from "../../firebase-applet-config.json";
import { Employee } from "../types";

// Re-use or initialize Firebase app
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
export const auth = getAuth(app);

// Configure Google Provider with required Google Sheets & Drive Scopes
const provider = new GoogleAuthProvider();
provider.addScope("https://www.googleapis.com/auth/spreadsheets");
provider.addScope("https://www.googleapis.com/auth/drive.file");
provider.setCustomParameters({
  prompt: "consent",
});

let cachedAccessToken: string | null = null;
let isSigningIn = false;

// Initialize Google Auth state listener
export function initGoogleAuth(
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) {
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
      } else if (!isSigningIn) {
        // Token in memory cleared on reload/idle
        if (onAuthFailure) onAuthFailure();
      }
    } else {
      cachedAccessToken = null;
      if (onAuthFailure) onAuthFailure();
    }
  });
}

// Interactive Google Sign-In with popup
export async function signInWithGoogleSheets(): Promise<{ user: User; accessToken: string }> {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error("Could not acquire Google Sheets access token.");
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (err: any) {
    console.warn("Google sign in notice:", err?.message || err);
    throw err;
  } finally {
    isSigningIn = false;
  }
}

export function getCachedGoogleToken(): string | null {
  return cachedAccessToken;
}

export async function signOutGoogleSheets(): Promise<void> {
  await signOut(auth);
  cachedAccessToken = null;
}

/* ============================================================
   GOOGLE SHEETS API INTEGRATION
   ============================================================ */

export interface GoogleSheetConfig {
  spreadsheetId: string;
  spreadsheetUrl: string;
  sheetName: string;
}

const STORAGE_KEY_SHEET_CONFIG = "gogolog_google_sheet_config";

export function getSavedSheetConfig(): GoogleSheetConfig | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SHEET_CONFIG);
    if (raw) return JSON.parse(raw);
  } catch {}
  return null;
}

export function saveSheetConfig(config: GoogleSheetConfig | null) {
  try {
    if (!config) {
      localStorage.removeItem(STORAGE_KEY_SHEET_CONFIG);
    } else {
      localStorage.setItem(STORAGE_KEY_SHEET_CONFIG, JSON.stringify(config));
    }
  } catch {}
}

/**
 * Creates a brand new dedicated Google Spreadsheet formatted for Employee ID & Password credentials
 */
export async function createStaffCredentialsSpreadsheet(
  shopName: string,
  accessToken: string
): Promise<GoogleSheetConfig> {
  const title = `${shopName || "GOGO LOG"} - Registered Staff Credentials & Passwords`;
  
  const createRes = await fetch("https://sheets.googleapis.com/v4/spreadsheets", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      properties: {
        title,
      },
      sheets: [
        {
          properties: {
            title: "Staff Passwords & IDs",
            gridProperties: {
              frozenRowCount: 1,
            },
          },
        },
      ],
    }),
  });

  if (!createRes.ok) {
    const errText = await createRes.text();
    throw new Error(`Failed to create spreadsheet: ${errText}`);
  }

  const data = await createRes.json();
  const spreadsheetId = data.spreadsheetId;
  const sheetName = data.sheets?.[0]?.properties?.title || "Staff Passwords & IDs";

  // Write headers
  const headers = [
    [
      "Registered At",
      "Employee Code",
      "Employee Name",
      "Login PIN / Password",
      "Mobile Number",
      "Department",
      "Designation",
      "Date of Joining",
      "Salary Type",
      "Basic Salary",
      "Account Status",
      "Shop Name / ID",
    ],
  ];

  await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(
      sheetName + "!A1:L1"
    )}?valueInputOption=USER_ENTERED`,
    {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        range: `${sheetName}!A1:L1`,
        majorDimension: "ROWS",
        values: headers,
      }),
    }
  );

  const config: GoogleSheetConfig = {
    spreadsheetId,
    spreadsheetUrl: `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
    sheetName,
  };

  saveSheetConfig(config);
  return config;
}

/**
 * Appends a new registered employee credential record to the connected Google Sheet
 */
export async function appendEmployeeToSheet(
  emp: Employee,
  shopInfo: { shopName: string; shopId: string },
  accessToken: string,
  spreadsheetId: string,
  sheetName: string = "Staff Passwords & IDs"
): Promise<boolean> {
  const row = [
    new Date().toLocaleString(),
    emp.employeeCode || emp.id,
    emp.name,
    emp.pin || emp.password || "1234",
    emp.mobile || "--",
    emp.department || "--",
    emp.designation || "--",
    emp.doj || "--",
    emp.salaryType || "monthly",
    emp.basicSalary || 0,
    emp.status || "active",
    `${shopInfo.shopName} (${shopInfo.shopId})`,
  ];

  const appendRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(
      sheetName + "!A:L"
    )}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        range: `${sheetName}!A:L`,
        majorDimension: "ROWS",
        values: [row],
      }),
    }
  );

  if (!appendRes.ok) {
    const errText = await appendRes.text();
    console.error("Failed to append row to Google Sheet:", errText);
    return false;
  }

  return true;
}

/**
 * Appends a newly registered Shop Owner ID & Password account to the connected Google Sheet
 */
export async function appendShopOwnerToSheet(
  shopDetails: {
    shopName: string;
    shopId: string;
    ownerId: string;
    ownerPassword: string;
  },
  accessToken: string,
  spreadsheetId: string,
  sheetName: string = "Staff Passwords & IDs"
): Promise<boolean> {
  const row = [
    new Date().toLocaleString(),
    "SHOP_OWNER",
    `Owner of ${shopDetails.shopName}`,
    shopDetails.ownerPassword,
    "N/A",
    "Administration / Ownership",
    "Store Owner",
    new Date().toISOString().slice(0, 10),
    "Owner Account",
    "N/A",
    "Active",
    `Login ID: ${shopDetails.ownerId} | Shop ID: ${shopDetails.shopId}`,
  ];

  const appendRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(
      sheetName + "!A:L"
    )}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        range: `${sheetName}!A:L`,
        majorDimension: "ROWS",
        values: [row],
      }),
    }
  );

  return appendRes.ok;
}

/**
 * Syncs all current registered employees in bulk to Google Sheets
 */
export async function syncAllEmployeesToSheet(
  employees: Employee[],
  shopInfo: { shopName: string; shopId: string },
  accessToken: string,
  spreadsheetId: string,
  sheetName: string = "Staff Passwords & IDs"
): Promise<number> {
  const rows = employees.map((emp) => [
    new Date().toLocaleString(),
    emp.employeeCode || emp.id,
    emp.name,
    emp.pin || emp.password || "1234",
    emp.mobile || "--",
    emp.department || "--",
    emp.designation || "--",
    emp.doj || "--",
    emp.salaryType || "monthly",
    emp.basicSalary || 0,
    emp.status || "active",
    `${shopInfo.shopName} (${shopInfo.shopId})`,
  ]);

  if (rows.length === 0) return 0;

  const appendRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(
      sheetName + "!A:L"
    )}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        range: `${sheetName}!A:L`,
        majorDimension: "ROWS",
        values: rows,
      }),
    }
  );

  if (!appendRes.ok) {
    const errText = await appendRes.text();
    throw new Error(`Google Sheets bulk sync failed: ${errText}`);
  }

  return rows.length;
}
