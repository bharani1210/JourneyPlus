package com.journeyplus.expense.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.journeyplus.expense.entity.ExpenseLine;
import com.journeyplus.expense.entity.ExpenseLineStatus;

@Repository
public interface ExpenseLineRepository extends JpaRepository<ExpenseLine, Long> {
    List<ExpenseLine> findByExpenseClaim_Id(Long expenseClaimId);
    List<ExpenseLine> findByStatus(ExpenseLineStatus status);
}
