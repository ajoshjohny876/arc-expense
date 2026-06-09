// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;
// Shared expenses: a group records who paid for what. Net balances are computed; members settle by paying in.
contract ArcExpense {
    struct Group { address creator; string name; address[] members; uint256 expenseCount; uint256 createdAt; }
    Group[] public groups;
    struct Expense { uint256 groupId; address payer; string desc; uint256 amount; uint256 at; }
    Expense[] public expenses;
    mapping(uint256 => uint256[]) public groupExpenses;
    mapping(uint256 => mapping(address => int256)) public net; // positive = owed to them
    mapping(uint256 => mapping(address => bool)) public isMember;
    event GroupCreated(uint256 indexed id, string name);
    event ExpenseAdded(uint256 indexed id, address payer, uint256 amount);
    event Settled(uint256 indexed groupId, address from, uint256 amount);
    function create(string calldata name, address[] calldata members) external {
        require(members.length > 0, "Need members");
        uint256 id = groups.length;
        groups.push(Group(msg.sender, name, members, 0, block.timestamp));
        for (uint256 i=0;i<members.length;i++) isMember[id][members[i]] = true;
        isMember[id][msg.sender] = true;
        emit GroupCreated(id, name);
    }
    // payer records an expense split equally among all members; each member owes share
    function addExpense(uint256 groupId, string calldata desc, uint256 amount) external {
        Group storage g = groups[groupId];
        require(isMember[groupId][msg.sender] && amount > 0, "Cannot add");
        uint256 n = g.members.length;
        uint256 share = amount / n;
        net[groupId][msg.sender] += int256(amount);
        for (uint256 i=0;i<n;i++) net[groupId][g.members[i]] -= int256(share);
        expenses.push(Expense(groupId, msg.sender, desc, amount, block.timestamp));
        groupExpenses[groupId].push(expenses.length-1);
        g.expenseCount++;
        emit ExpenseAdded(groupId, msg.sender, amount);
    }
    // a member who owes (negative net) settles by paying USDC into the contract toward a creditor
    function settle(uint256 groupId, address to) external payable {
        require(isMember[groupId][msg.sender] && msg.value > 0, "Cannot settle");
        net[groupId][msg.sender] += int256(msg.value);
        net[groupId][to] -= int256(msg.value);
        (bool ok,) = payable(to).call{value: msg.value}(""); require(ok,"f");
        emit Settled(groupId, msg.sender, msg.value);
    }
    function getGroup(uint256 id) external view returns (Group memory) { return groups[id]; }
    function balanceOf(uint256 groupId, address u) external view returns (int256) { return net[groupId][u]; }
    function getExpense(uint256 id) external view returns (Expense memory) { return expenses[id]; }
    function getGroupExpenses(uint256 id) external view returns (uint256[] memory) { return groupExpenses[id]; }
    function totalGroups() external view returns (uint256) { return groups.length; }
}