import api from "./apiConfig";

export const fetchPSPs = async () => {
  try {
    const response = await api.get("psps");
    return response.data;
  } catch (error) {
    console.error("Error fetching PSPs:", error);
    throw error;
  }
};


// Lawma Admin PSP Management
export const createPSP = async (payload) => {
  try {
    // Expected payload keys: companyName, adminName, phone, lga, address
    const response = await api.post("psps", payload);
    return response.data;
  } catch (error) {
    console.error("Error creating PSP:", error);
    throw error;
  }
};

export const deactivatePSP = async (pspId) => {
  try {
    // Common pattern for deactivation endpoints
    const response = await api.put(`psps/${pspId}/deactivate`);
    return response.data;
  } catch (error) {
    console.error("Error deactivating PSP:", error);
    throw error;
  }
};

export const activatePSP = async (pspId) => {
  try {
    // Common pattern for activation endpoints
    const response = await api.put(`psps/${pspId}/activate`);
    return response.data;
  } catch (error) {
    console.error("Error activating PSP:", error);
    throw error;
  }
};

export const changePSPStatus = async (pspId, status) => {
  try {
    // Convert status to lowercase as backend expects
    const normalizedStatus = status.toLowerCase();
    console.log(`Changing PSP ${pspId} status to: ${normalizedStatus}`);
    const response = await api.put(`psps/${pspId}/change-status`, { status: normalizedStatus });
    console.log(`PSP ${pspId} status change response:`, response.data);
    return response.data;
  } catch (error) {
    console.error(`Error changing PSP ${pspId} status:`, error);
    throw error;
  }
};

// GET /psps/roles: role names a PSP member can be given
export const fetchPSPRoles = async () => {
  const response = await api.get("psps/roles");
  const body = response.data;
  const list = Array.isArray(body) ? body : Array.isArray(body?.data) ? body.data : [];
  return list.map((r) => (typeof r === "string" ? r : r?.role || r?.name)).filter(Boolean);
};

export const addMember = async (pspId, memberData) => {
  try {
    // POST /lawma/psps/team/members, body: { name, email, phone_number, role } (all required)
    const params = pspId ? { pspId: String(pspId) } : undefined;
    const response = await api.post("lawma/psps/team/members", memberData, { params });
    return response.data;
  } catch (error) {
    console.error("Error adding member:", error);
    throw error;
  }
};

export const fetchMembers = async (pspId) => {
  try {
    const response = await api.get("lawma/psps/team/members", {
      params: { pspId: String(pspId) },
    });
    const body = response.data;
    const list = Array.isArray(body) ? body : Array.isArray(body?.data) ? body.data : null;
    if (!list) return body;

    // Keep only this PSP's members, in case the endpoint returns members of all PSPs
    const belongsToPsp = (m) => {
      const memberPspId = m?.psp_id ?? m?.pspId ?? m?.psp_details?._id ?? m?.psp_details?.id;
      return !memberPspId || String(memberPspId) === String(pspId);
    };
    const filtered = list.filter(belongsToPsp);
    return Array.isArray(body) ? filtered : { ...body, data: filtered };
  } catch (error) {
    console.error("Error fetching members:", error);
    throw error;
  }
};

// PUT /lawma/psps/team/members/{memberId}: update a PSP team member (details or status)
export const updateMember = async (memberId, pspId, payload) => {
  try {
    const params = pspId ? { pspId: String(pspId) } : undefined;
    const body = pspId ? { ...payload, pspId: String(pspId), psp_id: String(pspId) } : payload;
    const response = await api.put(`lawma/psps/team/members/${memberId}`, body, { params });
    return response.data;
  } catch (error) {
    console.error("Error updating member:", error);
    throw error;
  }
};

export const activateMember = (memberId, pspId) =>
  updateMember(memberId, pspId, { status: "active" });

export const deactivateMember = (memberId, pspId) =>
  updateMember(memberId, pspId, { status: "inactive" });

// DELETE /lawma/psps/team/members/{memberId}: remove a PSP team member
export const removeMember = async (memberId, pspId) => {
  try {
    const params = pspId ? { pspId: String(pspId) } : undefined;
    const response = await api.delete(`lawma/psps/team/members/${memberId}`, { params });
    return response.data;
  } catch (error) {
    console.error("Error removing member:", error);
    throw error;
  }
};

// GET /psps/permissions: the modules (and their privileges) a PSP role can be given.
// The spec doesn't document the response, so accept the common shapes and normalise to
// [{ id, name, value, privileges: [] }]. Returns [] when nothing usable comes back.
export const fetchPSPPermissions = async () => {
  const { data: body } = await api.get("psps/permissions");
  let src = body?.data ?? body;
  if (src && !Array.isArray(src) && (src.permissions || src.modules)) src = src.permissions || src.modules;

  const titleize = (v) => String(v).replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  const privNames = (p) => {
    if (Array.isArray(p)) return p.map((x) => (typeof x === "string" ? x : x?.name || x?.action || x?.label)).filter(Boolean);
    if (p && typeof p === "object") return Object.keys(p);
    return [];
  };

  let list = [];
  if (Array.isArray(src)) {
    const strings = src.filter((x) => typeof x === "string");
    if (strings.length && strings.length === src.length && strings.every((x) => /[:.]/.test(x))) {
      // e.g. ["reports:view", "reports:export"] → group by module
      const grouped = {};
      strings.forEach((x) => {
        const [mod, action] = x.split(/[:.]/);
        (grouped[mod] = grouped[mod] || []).push(titleize(action));
      });
      list = Object.entries(grouped).map(([value, privileges]) => ({ value, name: titleize(value), privileges }));
    } else {
      list = src.map((x) => {
        if (typeof x === "string") return { value: x, name: titleize(x), privileges: [] };
        const value = x?.value || x?.key || x?.module || x?.slug || x?.name;
        return {
          value,
          name: x?.label || x?.displayName || x?.name || x?.module || titleize(value || ""),
          privileges: privNames(x?.privileges || x?.actions || x?.permissions),
        };
      });
    }
  } else if (src && typeof src === "object") {
    list = Object.entries(src).map(([value, p]) => ({ value, name: titleize(value), privileges: privNames(p) }));
  }

  return list.filter((m) => m.value).map((m, i) => ({ id: m.value || i, ...m }));
};
