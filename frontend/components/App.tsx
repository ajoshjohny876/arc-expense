"use client";
import { useEffect, useState } from "react";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { parseEther, formatEther } from "viem";
import { ConnectButton } from "./ConnectButton";

const ADDR = (process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || "0x0") as `0x${string}`;
const ABI = [
  { name: "create", type: "function", stateMutability: "nonpayable", inputs: [{ name: "name", type: "string" }, { name: "members", type: "address[]" }], outputs: [] },
  { name: "addExpense", type: "function", stateMutability: "nonpayable", inputs: [{ name: "groupId", type: "uint256" }, { name: "desc", type: "string" }, { name: "amount", type: "uint256" }], outputs: [] },
  { name: "settle", type: "function", stateMutability: "payable", inputs: [{ name: "groupId", type: "uint256" }, { name: "to", type: "address" }], outputs: [] },
  { name: "getGroup", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "tuple", components: [{ name: "creator", type: "address" }, { name: "name", type: "string" }, { name: "members", type: "address[]" }, { name: "expenseCount", type: "uint256" }, { name: "createdAt", type: "uint256" }] }] },
  { name: "balanceOf", type: "function", stateMutability: "view", inputs: [{ name: "groupId", type: "uint256" }, { name: "u", type: "address" }], outputs: [{ type: "int256" }] },
  { name: "getExpense", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "tuple", components: [{ name: "groupId", type: "uint256" }, { name: "payer", type: "address" }, { name: "desc", type: "string" }, { name: "amount", type: "uint256" }, { name: "at", type: "uint256" }] }] },
  { name: "getGroupExpenses", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "uint256[]" }] },
  { name: "totalGroups", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
] as const;
const fmt = (a: string) => `${a.slice(0,6)}...${a.slice(-4)}`;

function Bal({ groupId, u }: { groupId: bigint; u: string }) {
  const { data: b } = useReadContract({ address: ADDR, abi: ABI, functionName: "balanceOf", args: [groupId, u as `0x${string}`] });
  const v = b !== undefined ? Number(formatEther(b > 0n ? b : -b)) * (b < 0n ? -1 : 1) : 0;
  return <span className={v>=0?"text-green-400":"text-red-400"}>{v>=0?"+":""}{v.toFixed(2)}</span>;
}

export default function App() {
  const { address, isConnected } = useAccount();
  const [tab, setTab] = useState<"view"|"create">("view");
  const [viewId, setViewId] = useState("0");
  const [exp, setExp] = useState({ desc: "", amount: "10" });
  const [settleTo, setSettleTo] = useState("");
  const [settleAmt, setSettleAmt] = useState("5");
  const [form, setForm] = useState({ name: "", rows: "" });
  const { data: total, refetch: rTotal } = useReadContract({ address: ADDR, abi: ABI, functionName: "totalGroups" });
  const { data: g, refetch: rG } = useReadContract({ address: ADDR, abi: ABI, functionName: "getGroup", args: [BigInt(viewId||"0")] });
  const { data: exps, refetch: rE } = useReadContract({ address: ADDR, abi: ABI, functionName: "getGroupExpenses", args: [BigInt(viewId||"0")] });
  const { writeContract, data: txHash, isPending, reset } = useWriteContract();
  const { isSuccess, isLoading: isConfirming } = useWaitForTransactionReceipt({ hash: txHash, query: { enabled: !!txHash } });
  useEffect(() => { if(!isSuccess) return; rTotal(); rG(); rE(); reset(); setExp({desc:"",amount:"10"}); setForm({name:"",rows:""}); setTab("view"); }, [isSuccess]); // eslint-disable-line
  const busy = isPending || isConfirming;
  const parsed = form.rows.split("\n").map(s=>s.trim()).filter(s=>s.startsWith("0x"));

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col">
      <header className="border-b border-gray-800 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3"><span className="text-2xl">🧮</span><span className="font-bold text-lg">Arc Expense</span><span className="text-xs bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded-full">{total?.toString() ?? "0"} groups</span></div>
        <ConnectButton />
      </header>
      <main className="flex-1 max-w-xl mx-auto w-full px-4 py-8 space-y-6">
        <div className="text-center"><h1 className="text-4xl font-extrabold bg-gradient-to-br from-emerald-400 to-green-500 bg-clip-text text-transparent">Split Expenses 🧮</h1><p className="text-gray-400 text-sm mt-1">Track who paid, settle up the net</p></div>
        {busy && <div className="text-center text-sm text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 rounded-xl py-3 animate-pulse">{isPending ? "Confirm in wallet..." : "Processing..."}</div>}
        <div className="flex gap-2">{(["view","create"] as const).map(t => <button key={t} onClick={() => setTab(t)} className={`flex-1 py-2 rounded-xl text-sm font-semibold capitalize transition-all ${tab===t?"bg-emerald-500 text-black":"bg-gray-800 text-gray-400 hover:bg-gray-700"}`}>{t==="create"?"New Group":"View Group"}</button>)}</div>
        {tab === "create" && <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-4">
          <div className="space-y-1"><label className="text-xs text-gray-500 uppercase tracking-wider">Group Name</label><input value={form.name} onChange={e=>setForm(f=>({...f,name:e.target.value}))} placeholder="Trip to Da Nang" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-emerald-500" /></div>
          <div className="space-y-1"><label className="text-xs text-gray-500 uppercase tracking-wider">Members (one per line)</label><textarea value={form.rows} onChange={e=>setForm(f=>({...f,rows:e.target.value}))} rows={4} placeholder={"0x...\n0x..."} className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm font-mono focus:outline-none focus:border-emerald-500 resize-none" /></div>
          <button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"create",args:[form.name,parsed as `0x${string}`[]]})} disabled={!isConnected||busy||!form.name||parsed.length===0} className="w-full py-3 font-bold rounded-xl bg-gradient-to-r from-emerald-500 to-green-500 text-black hover:opacity-90 disabled:opacity-40">{busy?"...":"Create Group 🧮"}</button>
        </div>}
        {tab === "view" && <div className="space-y-4">
          <input value={viewId} onChange={e=>setViewId(e.target.value)} placeholder="Group ID" type="number" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-emerald-500" />
          {g && <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-4">
            <h3 className="font-bold text-lg">{g.name}</h3>
            <div className="space-y-1">{g.members.map((m,i)=><div key={i} className="flex justify-between text-sm bg-gray-800 rounded-lg px-3 py-2"><span className="font-mono text-gray-300">{fmt(m)}</span><span className="font-bold"><Bal groupId={BigInt(viewId)} u={m} /> USDC</span></div>)}</div>
            <div className="bg-gray-800/50 rounded-xl p-3 space-y-2"><p className="text-xs text-gray-400">Add expense (split equally)</p><div className="flex gap-2"><input value={exp.desc} onChange={e=>setExp(x=>({...x,desc:e.target.value}))} placeholder="Dinner" className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none" /><input value={exp.amount} onChange={e=>setExp(x=>({...x,amount:e.target.value}))} type="number" className="w-20 bg-gray-800 border border-gray-700 rounded-lg px-2 py-2 text-sm focus:outline-none" /><button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"addExpense",args:[BigInt(viewId),exp.desc,parseEther(exp.amount||"0")]})} disabled={busy||!exp.desc} className="px-3 py-2 bg-emerald-500 text-black font-bold rounded-lg hover:bg-emerald-400 disabled:opacity-40 text-sm">{busy?"...":"Add"}</button></div></div>
            <div className="bg-gray-800/50 rounded-xl p-3 space-y-2"><p className="text-xs text-gray-400">Settle up (pay someone you owe)</p><div className="flex gap-2"><input value={settleTo} onChange={e=>setSettleTo(e.target.value)} placeholder="To 0x..." className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none" /><input value={settleAmt} onChange={e=>setSettleAmt(e.target.value)} type="number" className="w-20 bg-gray-800 border border-gray-700 rounded-lg px-2 py-2 text-sm focus:outline-none" /><button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"settle",args:[BigInt(viewId),settleTo as `0x${string}`],value:parseEther(settleAmt||"0")})} disabled={busy||!settleTo} className="px-3 py-2 bg-gray-700 text-white font-bold rounded-lg hover:bg-gray-600 disabled:opacity-40 text-sm">{busy?"...":"Pay"}</button></div></div>
          </div>}
        </div>}
      </main>
      <footer className="border-t border-gray-800 py-4 text-center text-gray-600 text-xs">Built on <a href="https://arc.network" target="_blank" rel="noopener noreferrer" className="text-emerald-400 hover:underline">Arc Network</a></footer>
    </div>
  );
}
