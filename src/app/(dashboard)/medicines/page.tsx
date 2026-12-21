
import { prisma } from "@/lib/prisma";
import { createCategory, createMedicine } from "./actions";
import { Pill, Plus, Tags } from "lucide-react";
import { connection } from "next/server";

export const instant = false;

export default async function MedicinesPage() {
  await connection();
  const [medicines, categories] = await Promise.all([
    prisma.medicine.findMany({
      include: { category: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.category.findMany({
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Medicine Management
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Register medicines and organize them into categories.
        </p>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm xl:col-span-2">
          <div className="mb-5 flex items-center gap-2">
            <Pill className="text-teal-700" size={21} />
            <h2 className="font-semibold text-slate-900">
              Register New Medicine
            </h2>
          </div>

          <form action={createMedicine} className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium">Medicine name *</label>
              <input name="name" required className="w-full rounded-lg border p-2.5" placeholder="e.g. Paracetamol 500mg" />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">Generic name</label>
              <input name="genericName" className="w-full rounded-lg border p-2.5" placeholder="e.g. Paracetamol" />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">SKU *</label>
              <input name="sku" required className="w-full rounded-lg border p-2.5" placeholder="e.g. MED-001" />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">Barcode</label>
              <input name="barcode" className="w-full rounded-lg border p-2.5" placeholder="Optional barcode" />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">Manufacturer</label>
              <input name="manufacturer" className="w-full rounded-lg border p-2.5" placeholder="Manufacturer name" />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">Unit *</label>
              <select name="unit" required className="w-full rounded-lg border p-2.5">
                <option value="">Select unit</option>
                <option value="Tablet">Tablet</option>
                <option value="Capsule">Capsule</option>
                <option value="Bottle">Bottle</option>
                <option value="Vial">Vial</option>
                <option value="Ampoule">Ampoule</option>
                <option value="Tube">Tube</option>
                <option value="Pack">Pack</option>
                <option value="Piece">Piece</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">Category *</label>
              <select name="categoryId" required className="w-full rounded-lg border p-2.5">
                <option value="">Select category</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">Minimum stock</label>
              <input name="minimumStock" type="number" min="0" defaultValue="10" className="w-full rounded-lg border p-2.5" />
            </div>

            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <input type="checkbox" name="requiresPrescription" className="h-4 w-4" />
              Prescription required
            </label>

            <button
              type="submit"
              disabled={categories.length === 0}
              className="flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-3 font-medium text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600 sm:col-span-2"
            >
              <Plus size={18} />
              Save Medicine
            </button>

            {categories.length === 0 && (
              <p className="text-sm text-amber-700 sm:col-span-2">
                Create a category first before registering a medicine.
              </p>
            )}
          </form>
        </section>

        <section className="h-fit rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-5 flex items-center gap-2">
            <Tags className="text-teal-700" size={21} />
            <h2 className="font-semibold text-slate-900">
              Add Category
            </h2>
          </div>

          <form action={createCategory} className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium">Category name *</label>
              <input name="name" required className="w-full rounded-lg border p-2.5" placeholder="e.g. Antibiotics" />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">Description</label>
              <textarea name="description" rows={3} className="w-full rounded-lg border p-2.5" placeholder="Optional description" />
            </div>

            <button
              type="submit"
              className="w-full rounded-lg border border-teal-700 px-4 py-2.5 font-medium text-teal-700 hover:bg-teal-50"
            >
              Add Category
            </button>
          </form>

          <div className="mt-6 border-t pt-4">
            <p className="mb-3 text-sm font-semibold text-slate-700">
              Existing Categories ({categories.length})
            </p>
            {categories.length === 0 ? (
              <p className="text-sm text-slate-500">No categories created yet.</p>
            ) : (
              <ul className="space-y-2">
                {categories.map((category) => (
                  <li key={category.id} className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">
                    {category.name}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b p-5">
          <h2 className="font-semibold text-slate-900">
            Registered Medicines
          </h2>
          <span className="rounded-full bg-teal-50 px-3 py-1 text-sm font-medium text-teal-700">
            {medicines.length} medicines
          </span>
        </div>

        {medicines.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">
            No medicines registered yet. Add your first medicine above.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-5 py-3">Medicine</th>
                  <th className="px-5 py-3">SKU</th>
                  <th className="px-5 py-3">Category</th>
                  <th className="px-5 py-3">Unit</th>
                  <th className="px-5 py-3">Minimum stock</th>
                  <th className="px-5 py-3">Prescription</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {medicines.map((medicine) => (
                  <tr key={medicine.id} className="hover:bg-slate-50">
                    <td className="px-5 py-4 font-medium text-slate-900">
                      {medicine.name}
                      {medicine.genericName && (
                        <p className="text-xs font-normal text-slate-500">
                          {medicine.genericName}
                        </p>
                      )}
                    </td>
                    <td className="px-5 py-4">{medicine.sku}</td>
                    <td className="px-5 py-4">{medicine.category.name}</td>
                    <td className="px-5 py-4">{medicine.unit}</td>
                    <td className="px-5 py-4">{medicine.minimumStock}</td>
                    <td className="px-5 py-4">
                      {medicine.requiresPrescription ? "Yes" : "No"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
