const service = require('../services/vendorService.emi.services');

async function addService(req, res) {
  try {
    const { vendor_id, service_name } = req.body;
    const inserted = await service.insertService(vendor_id, service_name);
    return res.status(200).json({ ok: true, data: inserted });
  } catch (err) {
    console.error('addService error:', err);
    return res.status(500).json({ ok: false, error: "Server error" });
  }
}

async function getServices(req, res) {
  try {
    const { vendor_id, service_ids } = req.body;

    let rows;

    if (!service_ids || service_ids.length === 0) {
      rows = await service.getServicesByVendor(vendor_id);
    } else {
      rows = await service.getServicesByIdsAndVendor(vendor_id, service_ids);
    }

    return res.status(200).json({ ok: true, data: rows });
  } catch (err) {
    console.error('getServices error:', err);
    return res.status(500).json({ ok: false, error: "Server error" });
  }
}

module.exports = { addService, getServices };
